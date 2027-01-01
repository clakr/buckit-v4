import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { answerAgent, askingAgentQuery } from "@/lib/auth";

export const Route = createFileRoute("/_signed-in/approve")({
  validateSearch: ({ client_id, redirect_uri }) => {
    if (typeof client_id !== "string" || typeof redirect_uri !== "string") {
      throw new Error("No agent is asking for access");
    }
    return { client_id, redirect_uri };
  },
  loaderDeps: ({ search: { client_id } }) => ({ agentId: client_id }),
  loader: ({ context: { queryClient }, deps: { agentId } }) =>
    queryClient.fetchQuery(askingAgentQuery(agentId)),
  component: Approve,
  errorComponent: () => (
    <main>
      <h1>This request doesn't work</h1>
      <p role="alert">Go back to your agent and connect again.</p>
    </main>
  ),
});

function Approve() {
  const { client_id: agentId, redirect_uri: returnAddress } = Route.useSearch();
  const { user } = Route.useRouteContext();
  const agent = Route.useLoaderData();
  const answer = useMutation({ mutationFn: answerAgent });

  return (
    <main>
      <h1>Connect {agent.name} to Buckit?</h1>
      <p>
        It will be able to see and change everything you have in Buckit, as {user.email}, until you
        revoke it.
      </p>
      <dl>
        <dt>Agent</dt>
        <dd>
          {agent.name}, from {new URL(agentId).host}
        </dd>
        <dt>Identity</dt>
        <dd>{agentId}</dd>
        <dt>Sends you back to</dt>
        <dd>{returnAddress}</dd>
      </dl>
      <p>Only approve this if you just started it yourself.</p>
      <Button disabled={answer.isPending} onClick={() => answer.mutate(true)}>
        Approve
      </Button>
      <Button disabled={answer.isPending} onClick={() => answer.mutate(false)}>
        Refuse
      </Button>
      {answer.isError && (
        <p role="alert">That didn't work. Go back to your agent and connect again.</p>
      )}
    </main>
  );
}
