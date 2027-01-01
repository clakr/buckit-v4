// Runs proofs on a copy of the domain package: pnpm prove [--minutes <limit>] [name...]
import { spawn } from "node:child_process";
import {
  cpSync,
  createWriteStream,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { minutes: { type: "string", default: "30" } },
});
const minutes = Number(values.minutes);
if (!(minutes > 0)) throw new Error("--minutes takes a number above 0.");

const repo = join(import.meta.dirname, "..");
const ending = ".prove.test.ts";
const all = readdirSync(join(repo, "packages/domain/test"))
  .filter((file) => file.endsWith(ending))
  .map((file) => file.slice(0, -ending.length));
const unknown = positionals.filter((name) => !all.includes(name));
if (unknown.length > 0) {
  throw new Error(`No proof named ${unknown.join(", ")}. There are: ${all.join(", ")}.`);
}

// The prover reads source files while it runs. On a copy, the real ones can be edited meanwhile.
const copy = mkdtempSync(join(tmpdir(), "buckit-proofs-"));
const domain = join(copy, "packages/domain");
mkdirSync(domain, { recursive: true });
cpSync(join(repo, "tsconfig.base.json"), join(copy, "tsconfig.base.json"));
for (const part of ["src", "test", "package.json", "tsconfig.json"]) {
  cpSync(join(repo, "packages/domain", part), join(domain, part), { recursive: true });
}
symlinkSync(join(repo, "node_modules"), join(copy, "node_modules"));
symlinkSync(join(repo, "packages/domain/node_modules"), join(domain, "node_modules"));

/** The time limit written in a proof, which tells the slow ones from the quick ones. */
const limitOf = (name: string) =>
  Math.max(
    0,
    ...Array.from(
      readFileSync(join(domain, "test", name + ending), "utf8").matchAll(/^ {2}([\d_]+),$/gm),
      ([, limit = "0"]) => Number(limit.replaceAll("_", "")),
    ),
  );
const waiting = [...new Set(positionals.length > 0 ? positionals : all)].sort(
  (a, b) => limitOf(b) - limitOf(a),
);

const running = new Set<number>();
/** Ends a proof with everything it started. Vitest's own limit can't interrupt the prover. */
const end = (group: number) => {
  try {
    process.kill(-group, "SIGKILL");
  } catch {
    // It had already ended.
  }
};
// Also when this script fails, so that no proof is left running.
process.on("exit", () => running.forEach(end));
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
  process.on(signal, () => {
    rmSync(copy, { recursive: true, force: true });
    process.exit(1);
  });
}

const logOf = (name: string) => join(copy, `${name}.log`);
const prove = (name: string) =>
  new Promise<boolean>((resolve) => {
    const started = Date.now();
    const log = createWriteStream(logOf(name));
    const proof = spawn(
      process.execPath,
      ["node_modules/vitest/vitest.mjs", "run", `test/${name}${ending}`],
      { cwd: domain, detached: true, stdio: ["ignore", "pipe", "pipe"] },
    );
    proof.stdout.pipe(log, { end: false });
    proof.stderr.pipe(log, { end: false });
    const group = proof.pid;
    let stopped = false;
    if (group !== undefined) running.add(group);
    const timer = setTimeout(() => {
      stopped = true;
      if (group !== undefined) end(group);
    }, minutes * 60_000);
    proof.on("error", (error) => log.write(String(error)));
    proof.on("close", (code) => {
      clearTimeout(timer);
      if (group !== undefined) running.delete(group);
      const seconds = Math.round((Date.now() - started) / 1000);
      const result = stopped ? "STOPPED" : code === 0 ? "proved" : "FAILED";
      log.end(() => {
        console.log(`${result} ${name} ${seconds}s`);
        if (result === "FAILED") console.log(readFileSync(logOf(name), "utf8").slice(0, 6000));
        resolve(result === "proved");
      });
    });
  });

const atOnce = Math.max(1, Math.floor(availableParallelism() / 2));
console.log(`${waiting.length} proofs, ${atOnce} at once, at most ${minutes} minutes each`);
const unproved: Array<string> = [];
await Promise.all(
  Array.from({ length: atOnce }, async () => {
    for (let name = waiting.shift(); name !== undefined; name = waiting.shift()) {
      if (!(await prove(name))) unproved.push(name);
    }
  }),
);

if (unproved.length === 0) {
  rmSync(copy, { recursive: true });
  console.log("Everything is proved.");
} else {
  console.log(`Not proved: ${unproved.join(", ")}. Full output is in ${copy}.`);
  process.exitCode = 1;
}
