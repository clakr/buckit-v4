import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AccountsGrid } from "@/components/accounts-grid";
import { accountsSearch } from "@/lib/accounts";
import { accountsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_signed-in/accounts/")({
  validateSearch: accountsSearch,
  // Without the rest of the search, so that sorting and filtering read nothing.
  loaderDeps: ({ search: { all } }) => ({ all }),
  loader: ({ context: { queryClient }, deps }) => queryClient.fetchQuery(accountsQuery(deps)),
  component: Accounts,
});

function Accounts() {
  const { user } = Route.useRouteContext();
  const search = Route.useSearch();
  const { all } = Route.useLoaderDeps();
  const { data: accounts } = useSuspenseQuery(accountsQuery({ all }));

  return (
    <main className="flex flex-col gap-4">
      <h1>Accounts</h1>
      <AccountsGrid accounts={accounts} userId={user.id} search={search} />
      <p>
        <Link
          from="/accounts/"
          to="/accounts"
          search={(before) => ({ ...before, page: undefined, all: all ? undefined : true })}
        >
          {all ? "Hide closed accounts" : "Show closed accounts"}
        </Link>
      </p>
    </main>
  );
}
