import * as Cloudflare from "@alchemy.run/cloudflare";
import { AgentId } from "@buckit/domain/Agent.id";
import { UserId } from "@buckit/domain/User.id";
import * as Effect from "effect/Effect";

const standInBinding = "STAND_IN";

/** Lets the stand-in user in. Only a server run by `alchemy dev` gets it, never a deployed one. */
export const standInEnv = { [standInBinding]: "allowed" };

/** One fixed user and agent for every request without an access token, where they are allowed. */
export const standIn = Effect.map(Cloudflare.WorkerEnvironment, (env: Record<string, unknown>) =>
  env[standInBinding] === "allowed"
    ? { userId: UserId.make("stand-in-user"), agentId: AgentId.make("stand-in-agent") }
    : undefined,
);
