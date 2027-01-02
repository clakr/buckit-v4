import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PlansTable } from "@/components/plans-table";
import { bucketsQuery, goalsQuery, plansQuery, listSearch } from "@/lib/queries";

export const Route = createFileRoute("/_signed-in/distributions")({
  validateSearch: listSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context: { queryClient }, deps }) =>
    Promise.all([
      queryClient.fetchQuery(plansQuery(deps)),
      queryClient.fetchQuery(bucketsQuery({ all: true })),
      queryClient.fetchQuery(goalsQuery({ all: true })),
    ]),
  component: Distributions,
});

function Distributions() {
  const { user } = Route.useRouteContext();
  const { data: buckets } = useSuspenseQuery(bucketsQuery({ all: true }));
  const { data: goals } = useSuspenseQuery(goalsQuery({ all: true }));
  const search = Route.useSearch();
  const { data: plans } = useSuspenseQuery(plansQuery(search));

  return (
    <main>
      <h1>Distributions</h1>
      <p>Past distributions are among the entries of their account, and in the activity log.</p>
      <h2>Distribution plans</h2>
      <PlansTable plans={plans} buckets={buckets} goals={goals} userId={user.id} />
      <p>
        {search.all === true ? (
          <Link to="/distributions">Hide closed plans</Link>
        ) : (
          <Link to="/distributions" search={{ all: true }}>
            Show closed plans
          </Link>
        )}
      </p>
    </main>
  );
}
