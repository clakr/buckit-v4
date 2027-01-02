import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { answerInvitation, invitationsQuery, invitedKind } from "@/lib/invitations";

export const Route = createFileRoute("/_signed-in/invitations")({
  loader: ({ context: { queryClient } }) => queryClient.fetchQuery(invitationsQuery),
  component: Invitations,
});

function Invitations() {
  const { queryClient } = Route.useRouteContext();
  const { data: invitations } = useSuspenseQuery(invitationsQuery);
  const answer = useMutation({
    mutationFn: answerInvitation,
    // What is shared now also belongs on the other pages.
    onSettled: () => queryClient.invalidateQueries(),
  });

  return (
    <main>
      <h1>Invitations</h1>
      {invitations.length === 0 && <p>No invitation is waiting for your answer.</p>}
      <ul>
        {invitations.map((invitation) => {
          const { accountId, bucketId, goalId, name, owner } = invitation;
          return (
            <li key={accountId ?? bucketId ?? goalId}>
              <p>
                {owner.name} ({owner.email}) wants to share the {invitedKind(invitation)} {name}{" "}
                with you.
              </p>
              <Button
                aria-label={`Accept ${name}`}
                disabled={answer.isPending}
                onClick={() => answer.mutate({ invitation, accept: true })}
              >
                Accept
              </Button>
              <Button
                aria-label={`Decline ${name}`}
                disabled={answer.isPending}
                onClick={() => answer.mutate({ invitation, accept: false })}
              >
                Decline
              </Button>
            </li>
          );
        })}
      </ul>
      {answer.isError && (
        <p role="alert">That didn't work. The invitation may have been cancelled.</p>
      )}
    </main>
  );
}
