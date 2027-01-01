// Saves everything a deployed server ever recorded: node backup.ts <stage>
import { mkdirSync, writeFileSync } from "node:fs";
import * as Schema from "effect/Schema";
import { Backup, databaseOf, GoogleAccount, historyOf, rowsOf, User } from "./remote.ts";

const stage = process.argv[2];
if (stage === undefined) throw new Error("Say which stage to back up.");

const auth = databaseOf("AuthDatabase", stage);
const events = historyOf(stage);

// A write answers only once its events are copied, so a gap means that something went wrong.
const places = new Map<string, number>();
for (const { stream, place } of events) {
  const expected = (places.get(stream) ?? 0) + 1;
  if (place !== expected) throw new Error(`Event ${expected} of ${stream} is missing. Try again.`);
  places.set(stream, place);
}

const madeAt = new Date().toISOString();
const backup = Schema.decodeUnknownSync(Backup)({
  format: 1,
  stage,
  madeAt,
  users: rowsOf(
    auth,
    User,
    'SELECT id, name, email, emailVerified, image, createdAt, updatedAt FROM "user"',
  ),
  googleAccounts: rowsOf(
    auth,
    GoogleAccount,
    `SELECT id, accountId, providerId, userId, createdAt, updatedAt FROM "account"`,
  ),
  events,
});

mkdirSync("backups", { recursive: true, mode: 0o700 });
const file = `backups/${stage}-${madeAt.replaceAll(":", "-").slice(0, 19)}.json`;
writeFileSync(file, `${JSON.stringify(backup, null, 1)}\n`, { mode: 0o600, flag: "wx" });
console.log(
  `Saved ${events.length} events of ${places.size} things and ${backup.users.length} users to ${file}`,
);
