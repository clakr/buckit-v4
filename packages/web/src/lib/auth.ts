import { oauthProviderClient } from "@better-auth/oauth-provider/client";
import { queryOptions } from "@tanstack/react-query";
import { createAuthClient } from "better-auth/client";
import { signInAgainIfRefused } from "@/lib/read";

/** Carries an agent's request along from the page's address, through sign-in and approval. */
const authClient = createAuthClient({ plugins: [oauthProviderClient()] });

/** Pages wait for it only once. If the session ends later, the next read leads to the sign-in page. */
export const sessionQuery = queryOptions({
  queryKey: ["session"],
  staleTime: "static",
  gcTime: Infinity,
  queryFn: async () => {
    const { data, error } = await authClient.getSession();
    if (error?.status === 401) return null;
    if (error) throw new Error("Could not check who is signed in", { cause: error });
    return data;
  },
});

export const signInWithGoogle = async () => {
  const { error } = await authClient.signIn.social({
    provider: "google",
    callbackURL: "/",
    errorCallbackURL: "/sign-in",
  });
  if (error) throw new Error("Could not reach Google", { cause: error });
};

export const signOut = async () => {
  const { error } = await authClient.signOut();
  if (error) throw new Error("Could not sign out", { cause: error });
};

export const askingAgentQuery = (agentId: string) =>
  queryOptions({
    queryKey: ["asking-agent", agentId],
    queryFn: async () => {
      const { data, error } = await authClient.oauth2.publicClient({
        query: { client_id: agentId },
      });
      signInAgainIfRefused(error?.status);
      if (error) throw new Error("Could not find out which agent is asking", { cause: error });
      return { name: data.client_name ?? agentId };
    },
  });

/** Approves or refuses the agent that is asking. The browser then goes back to that agent. */
export const answerAgent = async (accept: boolean) => {
  const { error } = await authClient.oauth2.consent({ accept });
  if (error) throw new Error("Could not answer the agent", { cause: error });
};

type ConnectedAgent = {
  readonly agentId: string;
  readonly name: string;
  readonly connectedAt: string | Date;
};

export const agentsQuery = queryOptions({
  queryKey: ["agents"],
  queryFn: async () => {
    const { data, error } = await authClient.$fetch<ConnectedAgent[]>("/agents");
    signInAgainIfRefused(error?.status);
    if (error) throw new Error("Could not load the connected agents", { cause: error });
    return data;
  },
});

export const revokeAgent = async (agentId: string) => {
  const { error } = await authClient.$fetch("/agents/revoke", {
    method: "POST",
    body: { agentId },
  });
  if (error) throw new Error("Could not revoke the agent", { cause: error });
};
