import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AccountsTable } from "@/components/accounts-table";
import { accountsQuery, listSearch } from "@/lib/queries";

export const Route = createFileRoute("/_signed-in/accounts/")({
  validateSearch: listSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ context: { queryClient }, deps }) => queryClient.fetchQuery(accountsQuery(deps)),
  component: Accounts,
});

function Accounts() {
  const { user } = Route.useRouteContext();
  const search = Route.useSearch();
  const { data: accounts } = useSuspenseQuery(accountsQuery(search));

  return (
    <main>
      <h1>Accounts</h1>
      <AccountsTable accounts={accounts} userId={user.id} />
      <p>
        {search.all === true ? (
          <Link to="/accounts">Hide closed accounts</Link>
        ) : (
          <Link to="/accounts" search={{ all: true }}>
            Show closed accounts
          </Link>
        )}
      </p>
    </main>
  );
}
