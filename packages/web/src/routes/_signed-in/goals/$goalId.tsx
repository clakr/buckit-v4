import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { GoalProgress, goalState, GoalTotals } from "@/components/goals-table";
import { NotFound } from "@/components/not-found";
import { HeldInAccounts, PurposePeople } from "@/components/purpose-details";
import { money, shownDate } from "@/lib/format";
import { accountsQuery, goalQuery } from "@/lib/queries";

export const Route = createFileRoute("/_signed-in/goals/$goalId")({
  loader: async ({ context: { queryClient }, params: { goalId } }) => {
    const [goal] = await Promise.all([
      queryClient.fetchQuery(goalQuery(goalId)),
      queryClient.fetchQuery(accountsQuery({})),
    ]);
    return { crumb: goal.name };
  },
  component: Goal,
  notFoundComponent: NotFound,
});

function Goal() {
  const { user } = Route.useRouteContext();
  const { goalId } = Route.useParams();
  const { data: goal } = useSuspenseQuery(goalQuery(goalId));
  const { data: accounts } = useSuspenseQuery(accountsQuery({}));

  return (
    <main>
      <h1>{goal.name}</h1>
      <dl>
        <dt>Target</dt>
        <dd>{money(goal.target.amount, goal.target)}</dd>
        <dt>Deadline</dt>
        <dd>{shownDate(goal.deadline)}</dd>
        {goal.progress !== undefined && (
          <>
            <dt>Progress</dt>
            <dd>
              <GoalProgress {...goal} />
            </dd>
          </>
        )}
        <dt>Holds</dt>
        <dd>
          <GoalTotals totals={goal.totals} />
        </dd>
        <dt>State</dt>
        <dd>{goalState(goal)}</dd>
        <dt>ID</dt>
        <dd>{goal.goalId}</dd>
      </dl>
      <h2>In each account</h2>
      <HeldInAccounts earmarks={goal.earmarks} accounts={accounts} userId={user.id} />
      <PurposePeople {...goal} />
    </main>
  );
}
