import { Link } from "@tanstack/react-router";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { money, shownDate } from "@/lib/format";
import type { Debt } from "@/lib/queries";

export const whoOwes = ({ direction }: Pick<Debt, "direction">) =>
  direction === "owedToUser" ? "Owed to you" : "Owed by you";

export function DebtsTable({ debts }: { readonly debts: ReadonlyArray<Debt> }) {
  if (debts.length === 0) return <p>There are no debts.</p>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Contact</TableHead>
          <TableHead>Who owes</TableHead>
          <TableHead>Outstanding</TableHead>
          <TableHead>Started with</TableHead>
          <TableHead>Started on</TableHead>
          <TableHead>Note</TableHead>
          <TableHead>State</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {debts.map((debt) => (
          <TableRow key={debt.debtId}>
            <TableCell>
              <Link to="/debts/$debtId" params={{ debtId: debt.debtId }}>
                {debt.contact.name}
              </Link>
            </TableCell>
            <TableCell>{whoOwes(debt)}</TableCell>
            <TableCell>{money(debt.outstanding, debt)}</TableCell>
            <TableCell>{money(debt.amount, debt)}</TableCell>
            <TableCell>{shownDate(debt.date)}</TableCell>
            <TableCell>{debt.note}</TableCell>
            <TableCell>{debt.settled ? "Settled" : "Outstanding"}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
