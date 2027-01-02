import { useMutation, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AccountsTable } from "@/components/accounts-table";
import { BucketsTable } from "@/components/buckets-table";
import { DebtsTable } from "@/components/debts-table";
import { GoalsTable } from "@/components/goals-table";
import { PlansTable } from "@/components/plans-table";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { signOut } from "@/lib/auth";
import { money, shownDate } from "@/lib/format";
import { type Overview as Shown, overviewQuery } from "@/lib/queries";

export const Route = createFileRoute("/_signed-in/")({
  loader: ({ context: { queryClient } }) => queryClient.fetchQuery(overviewQuery),
  component: Overview,
});

function Overview() {
  const { user } = Route.useRouteContext();
  const { data: overview } = useSuspenseQuery(overviewQuery);
  const { settings, invitations = [] } = overview;

  return (
    <main>
      <h1>Overview</h1>
      {settings.today !== null && <p>Today is {shownDate(settings.today)}.</p>}
      {invitations.length > 0 && (
        <p>
          <Link to="/invitations">Invitations that wait for your answer: {invitations.length}</Link>
        </p>
      )}
      <h2>Totals</h2>
      <Totals totals={overview.totals} />
      <h2>Estimated totals</h2>
      <EstimatedTotals estimatedTotals={overview.estimatedTotals} />
      <h2>Accounts</h2>
      <AccountsTable accounts={overview.accounts} userId={user.id} />
      <h2>Buckets</h2>
      <BucketsTable buckets={overview.buckets} userId={user.id} />
      <h2>Goals</h2>
      <GoalsTable goals={overview.goals} userId={user.id} />
      <h2>Debts</h2>
      <DebtTotals debtTotals={overview.debtTotals} />
      <DebtsTable debts={overview.debts} />
      <h2>Distribution plans</h2>
      <PlansTable
        plans={overview.distributionPlans}
        buckets={overview.buckets}
        goals={overview.goals}
        userId={user.id}
      />
      <p>Signed in as {user.email}</p>
      <SignOut />
    </main>
  );
}

function Totals({ totals }: Pick<Shown, "totals">) {
  if (totals.length === 0) return <p>There is no money yet.</p>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Currency</TableHead>
          <TableHead>Balance</TableHead>
          <TableHead>Unallocated funds</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {totals.map((total) => (
          <TableRow key={`${total.currency}:${total.decimals}`}>
            <TableCell>{total.currency}</TableCell>
            <TableCell>{money(total.balance, total)}</TableCell>
            <TableCell>{money(total.unallocated, total)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function EstimatedTotals({ estimatedTotals }: Pick<Shown, "estimatedTotals">) {
  if (estimatedTotals.length === 0) return <p>You haven't set a home currency yet.</p>;
  return (
    <>
      <p>Each one is all of your money again, so don't add them up.</p>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Home currency</TableHead>
            <TableHead>Balance</TableHead>
            <TableHead>Unallocated funds</TableHead>
            <TableHead>Exchange rates from</TableHead>
            <TableHead>Left out</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {estimatedTotals.map((total) => (
            <TableRow key={total.currency}>
              <TableCell>{total.currency}</TableCell>
              {"missingBecause" in total ? (
                <TableCell colSpan={4}>No estimate, because there is no exchange rate</TableCell>
              ) : (
                <>
                  <TableCell>{money(total.balance, total)}</TableCell>
                  <TableCell>{money(total.unallocated, total)}</TableCell>
                  <TableCell>
                    {total.ratesFrom === undefined ? "None needed" : shownDate(total.ratesFrom)}
                  </TableCell>
                  <TableCell>
                    {total.leftOut.length > 0 &&
                      `${total.leftOut.join(", ")}, because there is no exchange rate`}
                  </TableCell>
                </>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  );
}

function DebtTotals({ debtTotals }: Pick<Shown, "debtTotals">) {
  return (
    debtTotals.length > 0 && (
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Currency</TableHead>
            <TableHead>Owed by you</TableHead>
            <TableHead>Owed to you</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {debtTotals.map((total) => (
            <TableRow key={`${total.currency}:${total.decimals}`}>
              <TableCell>{total.currency}</TableCell>
              <TableCell>{money(total.owedByUser, total)}</TableCell>
              <TableCell>{money(total.owedToUser, total)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    )
  );
}

function SignOut() {
  const { queryClient } = Route.useRouteContext();
  const navigate = Route.useNavigate();
  const signingOut = useMutation({
    mutationFn: signOut,
    onSuccess: async () => {
      await navigate({ to: "/sign-in" });
      queryClient.clear();
    },
  });
  return (
    <>
      <Button disabled={signingOut.isPending} onClick={() => signingOut.mutate()}>
        Sign out
      </Button>
      {signingOut.isError && <p role="alert">You are still signed in. Try again.</p>}
    </>
  );
}
