import { Link } from "@tanstack/react-router";
import { Amounts } from "@/components/amounts";
import { Invited } from "@/components/invited";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { money } from "@/lib/format";
import { nameWithOwner, roleNames } from "@/lib/people";
import type { Account, Bucket } from "@/lib/queries";

/** What a bucket or goal holds in each account that the user is on. */
export function HeldInAccounts({
  earmarks,
  accounts,
  userId,
}: Pick<Bucket, "earmarks"> & {
  readonly accounts: ReadonlyArray<Account>;
  readonly userId: string;
}) {
  if (earmarks.length === 0) return <p>It holds nothing in your accounts.</p>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Account</TableHead>
          <TableHead>Amount</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {earmarks.map((earmark) => {
          const { accountId, accountName } = earmark;
          const people = accounts.find((account) => account.accountId === accountId)?.people;
          return (
            <TableRow key={accountId}>
              <TableCell>
                <Link to="/accounts/$accountId" params={{ accountId }}>
                  {nameWithOwner(accountName, people, userId)}
                </Link>
              </TableCell>
              <TableCell>{money(earmark.amount, earmark)}</TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

/** Who a shared bucket or goal is shared with, and what each of them set aside. */
export function PurposePeople({ people, invited }: Pick<Bucket, "people" | "invited">) {
  return (
    <>
      {people !== undefined && (
        <section>
          <h2>Shared with</h2>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Set aside</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {people.map(({ userId, name, email, role, setAside }) => (
                <TableRow key={userId}>
                  <TableCell>{name}</TableCell>
                  <TableCell>{email}</TableCell>
                  <TableCell>{roleNames[role]}</TableCell>
                  <TableCell>
                    <Amounts amounts={setAside} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      )}
      <Invited invited={invited} />
    </>
  );
}
