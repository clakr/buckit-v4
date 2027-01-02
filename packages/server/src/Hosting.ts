import * as Cloudflare from "@alchemy.run/cloudflare";
import { AlchemyContext } from "alchemy/AlchemyContext";
import { Stack } from "alchemy/Stack";
import * as Config from "effect/Config";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import { restoreEnv } from "./Restore.ts";
import { standInEnv } from "./StandIn.ts";

/** Holds the address people reach the server at. */
export const addressBinding = "ADDRESS";

/** The stages that may be deployed, each at its own address. */
const domains: Readonly<Record<string, string>> = {
  dev: "dev.buckit.clakr.dev",
  prod: "buckit.clakr.dev",
};

/**
 * Near Milan, where Cloudflare keeps the databases. One request makes many trips to the stored data, so
 * the server belongs next to that, not next to the user.
 */
const placement = { region: "aws:eu-south-1" };

/** Where the server runs: on the developer's machine, or at the address of its stage. */
export const hosting = Effect.gen(function* () {
  const env = { [addressBinding]: Cloudflare.Worker.URL };
  const context = yield* Effect.serviceOption(AlchemyContext);
  // The running server evaluates this too, without Alchemy. Its address is long settled by then.
  if (Option.isNone(context)) return { env };
  if (context.value.dev) return { env: { ...env, ...standInEnv } };

  const { stage } = yield* Stack;
  const restoreKey = yield* Config.option(Config.Redacted("RESTORE_KEY")).pipe(Effect.orDie);
  const domain = domains[stage];
  return domain === undefined
    ? yield* Effect.die(`Buckit has no address for the stage "${stage}"`)
    : { env: { ...env, ...restoreEnv(restoreKey) }, domain, workersDev: false, placement };
});
