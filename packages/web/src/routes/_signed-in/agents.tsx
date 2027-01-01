import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { agentsQuery, revokeAgent } from "@/lib/auth";

export const Route = createFileRoute("/_signed-in/agents")({
  loader: ({ context: { queryClient } }) => queryClient.fetchQuery(agentsQuery),
  component: Agents,
});

function Agents() {
  const { queryClient } = Route.useRouteContext();
  const { data: agents } = useSuspenseQuery(agentsQuery);
  const revoke = useMutation({
    mutationFn: revokeAgent,
    onSettled: () => queryClient.invalidateQueries(agentsQuery),
  });

  return (
    <main>
      <h1>Connected agents</h1>
      {agents.length === 0 && <p>No agent is connected.</p>}
      <ul>
        {agents.map(({ agentId, name, connectedAt }) => (
          <li key={agentId}>
            <p>
              {name}, from {new URL(agentId).host}, connected on{" "}
              {new Date(connectedAt).toLocaleDateString()}
            </p>
            <Button
              aria-label={`Revoke ${name}`}
              disabled={revoke.isPending}
              onClick={() => revoke.mutate(agentId)}
            >
              Revoke
            </Button>
          </li>
        ))}
      </ul>
      {revoke.isError && <p role="alert">The agent may still be connected. Try again.</p>}
      <Link to="/">Back</Link>
    </main>
  );
}
