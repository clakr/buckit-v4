import { useSuspenseInfiniteQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { accountState } from "@/components/accounts-table";
import { Invited } from "@/components/invited";
import { NotFound } from "@/components/not-found";
import { PagedEntries } from "@/components/paged-entries";
import { PurposeLink } from "@/components/purpose-link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { money } from "@/lib/format";
import { roleNames } from "@/lib/people";
import {
  type Account as Shown,
  accountEntriesQuery,
  accountQuery,
  bucketsQuery,
  goalsQuery,
} from "@/lib/queries";
import { settingsQuery } from "@/lib/settings";

export const Route = createFileRoute("/_signed-in/accounts/$accountId")({
  loader: async ({ context: { queryClient }, params: { accountId } }) => {
    const [account] = await Promise.all([
      queryClient.fetchQuery(accountQuery(accountId)),
      queryClient.fetchInfiniteQuery(accountEntriesQuery(accountId)),
      queryClient.fetchQuery(bucketsQuery({})),
      queryClient.fetchQuery(goalsQuery({})),
      queryClient.fetchQuery(settingsQuery),
    ]);
    return { crumb: account.name };
  },
  component: Account,
  notFoundComponent: NotFound,
});

function Account() {
  const { user } = Route.useRouteContext();
  const { accountId } = Route.useParams();
  const { data: account } = useSuspenseQuery(accountQuery(accountId));
  const entries = useSuspenseInfiniteQuery(accountEntriesQuery(accountId));
  const { people } = account;

  return (
    <main>
      <h1>{account.name}</h1>
      <dl>
        <dt>Balance</dt>
        <dd>{money(account.balance, account)}</dd>
        <dt>Unallocated funds</dt>
        <dd>{money(account.unallocated, account)}</dd>
        <dt>State</dt>
        <dd>{accountState(account)}</dd>
        <dt>ID</dt>
        <dd>{account.accountId}</dd>
      </dl>
      <h2>Set aside</h2>
      <Earmarks account={account} userId={user.id} />
      {people !== undefined && (
        <>
          <h2>Shared with</h2>
          <ul>
            {people.map(({ userId, name, email, role }) => (
              <li key={userId}>
                {name}, {email}, {roleNames[role]}
              </li>
            ))}
          </ul>
        </>
      )}
      <Invited invited={account.invited} />
      <h2>Entries</h2>
      <PagedEntries query={entries} userId={user.id} />
    </main>
  );
}

function Earmarks({
  account: { earmarks, people = [], ...unit },
  userId,
}: {
  readonly account: Shown;
  readonly userId: string;
}) {
  const { data: buckets } = useSuspenseQuery(bucketsQuery({}));
  const { data: goals } = useSuspenseQuery(goalsQuery({}));
  if (earmarks.length === 0) return <p>Nothing is set aside.</p>;
  const nameOf = (setter: string) =>
    setter === userId ? "You" : (people.find((one) => one.userId === setter)?.name ?? setter);

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>For</TableHead>
          <TableHead>Amount</TableHead>
          <TableHead>Set aside by</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {earmarks.map(({ amount, setAsideBy = [], ...purpose }) => (
          <TableRow key={purpose.bucketId ?? purpose.goalId}>
            <TableCell>
              <PurposeLink purpose={purpose} buckets={buckets} goals={goals} userId={userId} />
            </TableCell>
            <TableCell>{money(amount, unit)}</TableCell>
            <TableCell>
              {setAsideBy.length === 0 && "You"}
              {setAsideBy.map((part) => (
                <p key={part.userId}>
                  {nameOf(part.userId)}: {money(part.amount, unit)}
                </p>
              ))}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
