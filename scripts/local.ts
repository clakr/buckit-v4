// A local server in the background: pnpm local start [name] | pnpm local stop
// Each name keeps data of its own in .local, so data from older code can be tried with newer code.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";

const address = "http://localhost:1337";
const repo = join(import.meta.dirname, "..");
const folder = join(repo, ".local");
const groupFile = join(folder, "group");
const logFile = join(folder, "server.log");
const [, , action, name = "default"] = process.argv;

const answers = () =>
  fetch(`${address}/api/health`, { signal: AbortSignal.timeout(2000) }).then(
    ({ ok }) => ok,
    () => false,
  );

const stop = async () => {
  if (!existsSync(groupFile)) return console.log("No server was started with this command.");
  const group = Number(readFileSync(groupFile, "utf8"));
  for (const signal of ["SIGTERM", "SIGKILL"] as const) {
    try {
      process.kill(-group, signal);
    } catch {
      break;
    }
    await wait(3000);
  }
  rmSync(groupFile);
  if (await answers()) throw new Error(`Something still answers at ${address}.`);
  console.log("Stopped.");
};

const start = async () => {
  if (!/^[\w-]+$/.test(name)) throw new Error("A name takes letters, digits, - and _.");
  if (await answers()) throw new Error(`A server already answers at ${address}.`);
  mkdirSync(folder, { recursive: true });
  const log = openSync(logFile, "w");
  const server = spawn("pnpm", ["dev"], {
    cwd: repo,
    detached: true,
    stdio: ["ignore", log, log],
    env: {
      ...process.env,
      ALCHEMY_DIR: join(folder, "data", name),
      ALCHEMY_HOME: join(folder, "home"),
      DO_NOT_TRACK: "1",
    },
  });
  writeFileSync(groupFile, String(server.pid));
  for (const deadline = Date.now() + 180_000; Date.now() < deadline && server.exitCode === null;) {
    if (await answers()) {
      server.unref();
      return console.log(`Running at ${address} with the data of "${name}". Log: ${logFile}`);
    }
    await wait(1000);
  }
  console.log(readFileSync(logFile, "utf8").slice(-3000));
  await stop();
  throw new Error("The server didn't start.");
};

if (action === "start") await start();
else if (action === "stop") await stop();
else throw new Error("Use: pnpm local start [name] | pnpm local stop");
