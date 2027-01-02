import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { DebtsTable } from "@/components/debts-table";
import { debtsQuery, listSearch } from "@/lib/queries";

export const Route = createFileRoute("/_signed-in/debts/")({
  validateSearch: listSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context: { queryClient }, deps }) => queryClient.fetchQuery(debtsQuery(deps)),
  component: Debts,
});

function Debts() {
  const search = Route.useSearch();
  const { data: debts } = useSuspenseQuery(debtsQuery(search));

  return (
    <main>
      <h1>Debts</h1>
      <DebtsTable debts={debts} />
      <p>
        {search.all === true ? (
          <Link to="/debts">Hide settled debts</Link>
        ) : (
          <Link to="/debts" search={{ all: true }}>
            Show settled debts
          </Link>
        )}
      </p>
    </main>
  );
}
