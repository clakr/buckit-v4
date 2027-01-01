import * as Cloudflare from "@alchemy.run/cloudflare";
import { AlchemyContext } from "alchemy/AlchemyContext";
import { Stack } from "alchemy/Stack";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import { standInEnv } from "./StandIn.ts";

/** Holds the address people reach the server at. */
export const addressBinding = "ADDRESS";

/** The stages that may be deployed, each at its own address. */
const domains: Readonly<Record<string, string>> = { dev: "dev.buckit.clakr.dev" };

/** Where the server runs: on the developer's machine, or at the address of its stage. */
export const hosting = Effect.gen(function* () {
  const env = { [addressBinding]: Cloudflare.Worker.URL };
  const context = yield* Effect.serviceOption(AlchemyContext);
  // The running server evaluates this too, without Alchemy. Its address is long settled by then.
  if (Option.isNone(context)) return { env };
  if (context.value.dev) return { env: { ...env, ...standInEnv } };

  const { stage } = yield* Stack;
  const domain = domains[stage];
  return domain === undefined
    ? yield* Effect.die(`Buckit has no address for the stage "${stage}"`)
    : { env, domain, workersDev: false };
});
