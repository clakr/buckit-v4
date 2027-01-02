import { Link } from "@tanstack/react-router";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { accountColumns, accountState } from "@/lib/accounts";
import { money } from "@/lib/format";
import { peopleNames } from "@/lib/people";
import type { Account } from "@/lib/queries";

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
          {Object.entries(accountColumns).map(([id, name]) => (
            <TableHead key={id}>{name}</TableHead>
          ))}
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
