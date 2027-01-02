// Fills an empty deployed server from a backup: node restore.ts <stage> <file>
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { PastEvent } from "@buckit/domain/History/recordedEvents";
import * as Schema from "effect/Schema";
import { addRows, Backup, databaseOf, historyOf, rowsOf } from "./remote.ts";

const [, , stage, file] = process.argv;
if (stage === undefined || file === undefined) throw new Error("Say which stage and which file.");
const backup = Schema.decodeUnknownSync(Backup)(JSON.parse(readFileSync(file, "utf8")));

// Checked before anything is changed, because this code may be newer than the backup.
const readable = Schema.decodeUnknownSync(PastEvent);
for (const event of backup.events) readable(event);

// A server's clock can step back a little, but a restore takes only times that go forward.
const latest = new Map<string, string>();
const past = backup.events.map((event) => {
  const before = latest.get(event.stream) ?? "";
  const recordedAt = event.recordedAt < before ? before : event.recordedAt;
  latest.set(event.stream, recordedAt);
  return { ...event, recordedAt };
});

const auth = databaseOf("AuthDatabase", stage);
const Id = Schema.Struct({ id: Schema.String });
const usersThere = () => new Set(rowsOf(auth, Id, 'SELECT id FROM "user"').map(({ id }) => id));
const users = new Set(backup.users.map(({ id }) => id));
if (!usersThere().isSubsetOf(users)) {
  throw new Error("Someone who isn't in the backup has signed in there. Restore an empty server.");
}

const batchSize = 200;

// What an interrupted restore of this same backup left behind is fine: whole batches of it. Anything
// else isn't, such as what an older backup left behind.
const inBackup = Map.groupBy(past, ({ stream }) => stream);
for (const [stream, there] of Map.groupBy(historyOf(stage), (event) => event.stream)) {
  const events = inBackup.get(stream) ?? [];
  const whole = there.length === events.length || there.length % batchSize === 0;
  if (!whole || there.some(({ recordedAt }, index) => events[index]?.recordedAt !== recordedAt)) {
    throw new Error(
      "Something that isn't in the backup is recorded there. Restore an empty server.",
    );
  }
}

// Ctrl-C stops the restore at the next step instead of at once, so that the server gets closed.
let stopped = false;
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
  process.on(signal, () => {
    stopped = true;
    console.error("Stopping. Closing the server to restores first, so wait for this to end.");
  });
}

// Production has secrets of its own.
const secrets = stage === "prod" ? ["--env-file", ".env.prod"] : [];

const deploy = (env: Readonly<Record<string, string>>): string => {
  const args = ["--stage", stage, "--yes", ...secrets];
  const out = execFileSync("pnpm", ["exec", "alchemy", "deploy", ...args], {
    encoding: "utf8",
    env: { ...process.env, RESTORE_KEY: "", ...env },
    stdio: ["ignore", "pipe", "inherit"],
  });
  const url = /url: '(https:[^']+)'/.exec(out)?.[1];
  if (url === undefined) throw new Error(`The deployment gave no address:\n${out}`);
  return new URL("/api/restore", url).href;
};

/** Asks until the answer is the wanted one. A new deployment takes a moment to reach every place. */
const until = async (wanted: number, ask: () => Promise<Response>): Promise<string> => {
  for (let attempt = 1; ; attempt++) {
    const answer = await ask();
    const text = await answer.text();
    if (answer.status === wanted) return text;
    if (attempt === 20 || answer.status === 409) throw new Error(`${answer.status} ${text}`);
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
};

const key = randomBytes(32).toString("base64url");

const fill = async () => {
  const route = deploy({ RESTORE_KEY: key });
  addRows(auth, "user", backup.users);
  addRows(auth, "account", backup.googleAccounts);
  if (!users.isSubsetOf(usersThere())) {
    throw new Error("Someone signed in meanwhile. Empty the server and restore it again.");
  }
  for (const [stream, events] of inBackup) {
    for (let restored = 0; restored < events.length; restored += batchSize) {
      if (stopped) throw new Error("Stopped halfway. Run the same restore again to finish it.");
      const batch = events.slice(restored, restored + batchSize);
      const version = await until(200, () =>
        fetch(route, {
          method: "POST",
          headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
          body: JSON.stringify({ stream, restored, events: batch }),
        }),
      );
      if (Number(version) !== restored + batch.length) {
        throw new Error(`${stream} has ${version} events after event ${restored + batch.length}.`);
      }
    }
  }
};

const close = async () => {
  try {
    const route = deploy({});
    await until(404, () => fetch(route, { method: "POST" }));
  } catch (error) {
    console.error("The server may still accept restores. Deploy it once more to close it.");
    throw error;
  }
};

await fill().finally(close);
console.log(`Restored ${backup.events.length} events and ${backup.users.length} users.`);
