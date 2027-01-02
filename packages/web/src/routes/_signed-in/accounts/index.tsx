import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { AccountsGrid } from "@/components/accounts-grid";
import { accountsSearch } from "@/lib/accounts";
import { accountsQuery } from "@/lib/queries";

/** Closed ones too, as they have a tab. */
const allAccounts = accountsQuery({ all: true });

export const Route = createFileRoute("/_signed-in/accounts/")({
  validateSearch: accountsSearch,
  loader: ({ context: { queryClient } }) => queryClient.fetchQuery(allAccounts),
  component: Accounts,
});

function Accounts() {
  const { user } = Route.useRouteContext();
  const search = Route.useSearch();
  const { data: accounts } = useSuspenseQuery(allAccounts);

  return (
    <main className="flex flex-col gap-4">
      <h1>Accounts</h1>
      <AccountsGrid accounts={accounts} userId={user.id} search={search} />
    </main>
  );
}
