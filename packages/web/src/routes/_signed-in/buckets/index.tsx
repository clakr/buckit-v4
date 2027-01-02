import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BucketsTable } from "@/components/buckets-table";
import { bucketsQuery, listSearch } from "@/lib/queries";

export const Route = createFileRoute("/_signed-in/buckets/")({
  validateSearch: listSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context: { queryClient }, deps }) => queryClient.fetchQuery(bucketsQuery(deps)),
  component: Buckets,
});

function Buckets() {
  const { user } = Route.useRouteContext();
  const search = Route.useSearch();
  const { data: buckets } = useSuspenseQuery(bucketsQuery(search));

  return (
    <main>
      <h1>Buckets</h1>
      <BucketsTable buckets={buckets} userId={user.id} />
      <p>
        {search.all === true ? (
          <Link to="/buckets">Hide closed buckets</Link>
        ) : (
          <Link to="/buckets" search={{ all: true }}>
            Show closed buckets
          </Link>
        )}
      </p>
    </main>
  );
}
