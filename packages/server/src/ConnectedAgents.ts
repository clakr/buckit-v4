import type { CimdOptions } from "@better-auth/cimd";
import { AgentId } from "@buckit/domain/Agent.id";
import { UserId } from "@buckit/domain/User.id";
import { createAuthEndpoint, sessionMiddleware } from "better-auth/api";
import type { BetterAuthPlugin, DBAdapter } from "better-auth/types";
import * as Hex from "effect/encoding/Hex";
import * as Schema from "effect/Schema";

/** The agents that may ask for access, each by the address where it publishes who it is. */
export const knownAgents: ReadonlySet<string> = new Set([
  "https://claude.ai/oauth/claude-code-client-metadata",
  "https://opencode.ai/oauth/opencode/client.json",
]);

/**
 * Fetches what an agent publishes about itself. Cloudflare refuses to connect a deployed Worker to a
 * private address, whatever the name resolves to, and a redirect is handed back instead of followed.
 */
export const fetchAgentDocument: CimdOptions["fetchClientMetadataResource"] = (input, init) =>
  fetch(input, { ...init, redirect: "manual" });

/** How an access token is stored, so that the database never holds one that works. */
export const hashToken = async (token: string) =>
  Hex.encode(
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))),
  );

type Adapter = Pick<DBAdapter, "findOne" | "findMany">;

/** Whose agent an access token belongs to. None when it expired, was revoked or is for elsewhere. */
export const connectedAgentOf = async (adapter: Adapter, token: string, resource: string) => {
  const access = await adapter.findOne<{
    clientId: string;
    userId: string | null;
    resources: ReadonlyArray<string> | null;
    confirmation: unknown;
    expiresAt: Date;
    revoked: Date | null;
  }>({
    model: "oauthAccessToken",
    where: [{ field: "token", value: await hashToken(token) }],
  });
  if (
    access === null ||
    access.userId === null ||
    access.revoked ||
    access.expiresAt <= new Date() ||
    !access.resources?.includes(resource) ||
    // Such a token only counts together with a proof, which is not checked here.
    access.confirmation
  ) {
    return undefined;
  }

  const { clientId, userId } = access;
  const [consent, user] = await Promise.all([
    adapter.findOne({
      model: "oauthConsent",
      where: [
        { field: "clientId", value: clientId },
        { field: "userId", value: userId },
      ],
    }),
    adapter.findOne<{ email: string }>({ model: "user", where: [{ field: "id", value: userId }] }),
  ]);
  return consent === null || user === null
    ? undefined
    : { userId: UserId.make(userId), agentId: AgentId.make(clientId), email: user.email };
};

/** The names that agents publish for themselves. They stay known after the agent is revoked. */
export const agentNamesOf = async (
  adapter: Adapter,
  agentIds: ReadonlyArray<string>,
): Promise<Readonly<Record<string, string>>> => {
  if (agentIds.length === 0) return {};
  const clients = await adapter.findMany<{ clientId: string; name: string | null }>({
    model: "oauthClient",
    where: [{ field: "clientId", operator: "in", value: [...agentIds] }],
  });
  return Object.fromEntries(
    clients.flatMap(({ clientId, name }) => (name === null ? [] : [[clientId, name]])),
  );
};

/** The users with these IDs, as the people they share something with see them. */
export const peopleNamed = async (adapter: Adapter, userIds: ReadonlyArray<string>) => {
  if (userIds.length === 0) return [];
  const users = await adapter.findMany<{ id: string; name: string; email: string }>({
    model: "user",
    where: [{ field: "id", operator: "in", value: [...userIds] }],
  });
  return users.map(({ id, name, email }) => ({ userId: UserId.make(id), name, email }));
};

/** Lets a user see the agents they approved and revoke one. */
export const connectedAgents = {
  id: "connected-agents",
  endpoints: {
    listAgents: createAuthEndpoint(
      "/agents",
      { method: "GET", use: [sessionMiddleware] },
      async ({ context: { adapter, session }, json }) => {
        const consents = await adapter.findMany<{ clientId: string; createdAt: Date }>({
          model: "oauthConsent",
          where: [{ field: "userId", value: session.user.id }],
          sortBy: { field: "createdAt", direction: "asc" },
        });
        const names = await agentNamesOf(
          adapter,
          consents.map(({ clientId }) => clientId),
        );
        return json(
          consents.map(({ clientId, createdAt }) => ({
            agentId: clientId,
            name: names[clientId] ?? clientId,
            connectedAt: createdAt,
          })),
        );
      },
    ),
    revokeAgent: createAuthEndpoint(
      "/agents/revoke",
      {
        method: "POST",
        use: [sessionMiddleware],
        body: Schema.toStandardSchemaV1(Schema.Struct({ agentId: Schema.NonEmptyString })),
      },
      async ({ body: { agentId }, context: { adapter, session }, json }) => {
        const where = [
          { field: "clientId", value: agentId },
          { field: "userId", value: session.user.id },
        ];
        // Without the consent no token works, so access ends here. The rest is so that none of them
        // works again when the user approves the same agent later.
        for (const model of ["oauthConsent", "oauthAccessToken", "oauthRefreshToken"]) {
          await adapter.deleteMany({ model, where });
        }
        // A renewal that was under way can have made new ones in the meantime.
        for (const model of ["oauthRefreshToken", "oauthAccessToken"]) {
          await adapter.deleteMany({ model, where });
        }
        return json({ revoked: agentId });
      },
    ),
  },
} satisfies BetterAuthPlugin;
