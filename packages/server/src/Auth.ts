import { BetterAuth } from "@alchemy.run/better-auth";
import { CloudflareD1 } from "@alchemy.run/better-auth/CloudflareD1";
import * as Cloudflare from "@alchemy.run/cloudflare";
import { cimd } from "@better-auth/cimd";
import { mcp } from "@better-auth/mcp";
import type { AgentId } from "@buckit/domain/Agent.id";
import { UserId } from "@buckit/domain/User.id";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import * as Config from "effect/Config";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";
import {
  agentNamesOf,
  connectedAgents,
  connectedAgentOf,
  fetchAgentDocument,
  hashToken,
  knownAgents,
  peopleNamed,
} from "./ConnectedAgents.ts";
import { addressBinding } from "./Hosting.ts";

const AuthDatabase = Cloudflare.D1.Database("AuthDatabase");

const normalized = (email: string) => email.trim().toLowerCase();

const makeAuth = Effect.gen(function* () {
  const env: Record<string, unknown> = yield* Cloudflare.WorkerEnvironment;
  const bound = env[addressBinding];
  // A deployment evaluates this too, to make the tables, before the server has its address.
  const address = typeof bound === "string" ? bound : "http://localhost";
  const resource = new URL("/mcp", address).href;
  const clientId = yield* Config.String("GOOGLE_CLIENT_ID");
  const clientSecret = yield* Config.Redacted("GOOGLE_CLIENT_SECRET");
  const invited = new Set(
    Redacted.value(yield* Config.Redacted("INVITED_EMAILS"))
      .split(",")
      .map(normalized),
  );
  const isInvited = (email: string) => invited.has(normalized(email));

  const auth = yield* BetterAuth({
    baseURL: address,
    socialProviders: {
      google: {
        clientId,
        clientSecret: Redacted.value(clientSecret),
        // Every request checks the stored address against the invite list, so it has to stay current.
        overrideUserInfoOnSignIn: true,
      },
    },
    account: { encryptOAuthTokens: true },
    user: {
      validateUserInfo: ({ user: { email, emailVerified } }) => {
        if (emailVerified !== true) return { error: "email_not_verified" };
        return typeof email === "string" && isInvited(email) ? undefined : { error: "not_invited" };
      },
    },
    hooks: {
      // Ends the session of someone who was taken off the invite list.
      before: createAuthMiddleware(async (ctx) => {
        const session = await getSessionFromCtx(ctx);
        if (session === null || isInvited(session.user.email)) return;
        await ctx.context.internalAdapter.deleteSession(session.session.token);
        throw new APIError("UNAUTHORIZED");
      }),
    },
    // Only `/agents/revoke` takes access away, because it deletes the tokens too. And access is all or
    // nothing, so there is no part of it to change.
    disabledPaths: ["/oauth2/delete-consent", "/oauth2/update-consent"],
    plugins: [
      mcp({
        resource,
        loginPage: "/sign-in",
        consentPage: "/approve",
        scopes: ["offline_access"],
        grantTypes: ["authorization_code", "refresh_token"],
        // Access tokens are looked up at every request instead, so that revoking one works at once.
        disableJwtPlugin: true,
        storeTokens: { hash: hashToken },
        resourceSeedScope: "process",
        // Otherwise anyone signed in could register an agent or open up another address.
        clientPrivileges: () => false,
        resourcePrivileges: () => false,
      }),
      cimd({
        fetchClientMetadataResource: fetchAgentDocument,
        metadataProfile: "mcp-2026-07-28",
        metadataStaleIfError: "24h",
        isMetadataDocumentUrlAllowed: (agentId) => knownAgents.has(agentId),
      }),
      connectedAgents,
    ],
    advanced: {
      database: { generateId: "uuid" },
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
    },
  });

  const database = Effect.flatMap(auth.auth, ({ $context }) =>
    Effect.promise(async () => (await $context).adapter),
  );

  return {
    /** Where this server is reached. */
    address: new URL(address).origin,
    /** Answers everything about signing in and connecting an agent. */
    fetch: auth.fetch,
    /** Where an agent finds out how to ask for access. */
    accessInstructions: new URL("/.well-known/oauth-protected-resource/mcp", address).href,
    /** The user and agent an access token stands for, as long as the user is invited. */
    connectedAgentOf: (token: string) =>
      Effect.gen(function* () {
        const adapter = yield* database;
        const agent = yield* Effect.promise(() => connectedAgentOf(adapter, token, resource));
        return agent !== undefined && isInvited(agent.email) ? agent : undefined;
      }),
    /** The user whose session a request comes with, as long as they are invited. */
    signedInUserOf: (headers: Headers) =>
      // Only an answer of Better Auth's own can renew the cookie along with the session.
      auth.api.getSession({ headers, query: { disableRefresh: true } }).pipe(
        Effect.map((session) =>
          session !== null && isInvited(session.user.email)
            ? UserId.make(session.user.id)
            : undefined,
        ),
        Effect.catch((error) =>
          error.statusCode === 401 ? Effect.succeed(undefined) : Effect.die(error),
        ),
      ),
    /** Who the users with these IDs are. One that doesn't exist is left out. */
    peopleNamed: (userIds: ReadonlyArray<UserId>) =>
      Effect.flatMap(database, (adapter) => Effect.promise(() => peopleNamed(adapter, userIds))),
    /** The names of agents by their IDs, revoked ones included. One without a name is left out. */
    agentNamesOf: (agentIds: ReadonlyArray<AgentId>) =>
      Effect.flatMap(database, (adapter) => Effect.promise(() => agentNamesOf(adapter, agentIds))),
  };
});

/** Who the users are, and which sessions and agents they have. Only an invited person gets in. */
export class Auth extends Context.Service<Auth, Effect.Success<typeof makeAuth>>()("Buckit/Auth") {
  static readonly layer = Layer.effect(Auth, makeAuth).pipe(
    Layer.provide(CloudflareD1(AuthDatabase)),
  );
}
