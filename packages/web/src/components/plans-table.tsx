import { Link } from "@tanstack/react-router";
import { type KnownPurposes, PurposeLink } from "@/components/purpose-link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { lineSize } from "@/lib/activity";
import type { Plan } from "@/lib/queries";

export function PlansTable({
  plans,
  ...known
}: { readonly plans: ReadonlyArray<Plan> } & KnownPurposes) {
  if (plans.length === 0) return <p>There are no distribution plans.</p>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Distribution plan</TableHead>
          <TableHead>Currency</TableHead>
          <TableHead>Lines</TableHead>
          <TableHead>State</TableHead>
          <TableHead>ID</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {plans.map((plan) => (
          <TableRow key={plan.planId}>
            <TableCell>{plan.name}</TableCell>
            <TableCell>{plan.currency}</TableCell>
            <TableCell>
              {plan.earmarks.map((line) => (
                <p key={line.bucketId ?? line.goalId}>
                  <PurposeLink purpose={line} {...known} /> {lineSize(line, plan)}
                </p>
              ))}
              {plan.debts.map((line) => (
                <p key={line.debtId}>
                  <Link to="/debts/$debtId" params={{ debtId: line.debtId }}>
                    Debt with {line.contact?.name ?? line.debtId}
                  </Link>{" "}
                  {lineSize(line, plan)}
                </p>
              ))}
            </TableCell>
            <TableCell>{plan.closed ? "Closed" : "Open"}</TableCell>
            <TableCell>{plan.planId}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
