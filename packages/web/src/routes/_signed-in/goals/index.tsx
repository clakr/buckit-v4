import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { GoalsTable } from "@/components/goals-table";
import { goalsQuery, listSearch } from "@/lib/queries";

export const Route = createFileRoute("/_signed-in/goals/")({
  validateSearch: listSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context: { queryClient }, deps }) => queryClient.fetchQuery(goalsQuery(deps)),
  component: Goals,
});

function Goals() {
  const { user } = Route.useRouteContext();
  const search = Route.useSearch();
  const { data: goals } = useSuspenseQuery(goalsQuery(search));

  return (
    <main>
      <h1>Goals</h1>
      <GoalsTable goals={goals} userId={user.id} />
      <p>
        {search.all === true ? (
          <Link to="/goals">Hide ended goals</Link>
        ) : (
          <Link to="/goals" search={{ all: true }}>
            Show ended goals
          </Link>
        )}
      </p>
    </main>
  );
}
