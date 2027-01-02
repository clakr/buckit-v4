import { Link } from "@tanstack/react-router";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { money } from "@/lib/format";
import { peopleNames } from "@/lib/people";
import type { Account } from "@/lib/queries";

export const accountState = ({ closed, overdrawn, overEarmarked }: Account) => {
  if (closed) return "Closed";
  const problems = [
    ...(overdrawn ? ["overdrawn"] : []),
    ...(overEarmarked ? ["over-earmarked"] : []),
  ];
  return problems.length === 0 ? "Open" : `Open, ${problems.join(", ")}`;
};

export function AccountsTable({
  accounts,
  userId,
}: {
  readonly accounts: ReadonlyArray<Account>;
  readonly userId: string;
}) {
  if (accounts.length === 0) return <p>There are no accounts.</p>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Account</TableHead>
          <TableHead>Balance</TableHead>
          <TableHead>Unallocated funds</TableHead>
          <TableHead>Shared with</TableHead>
          <TableHead>State</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {accounts.map((account) => (
          <TableRow key={account.accountId}>
            <TableCell>
              <Link to="/accounts/$accountId" params={{ accountId: account.accountId }}>
                {account.name}
              </Link>
            </TableCell>
            <TableCell>{money(account.balance, account)}</TableCell>
            <TableCell>{money(account.unallocated, account)}</TableCell>
            <TableCell>{peopleNames(account.people, userId)}</TableCell>
            <TableCell>{accountState(account)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
