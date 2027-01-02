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
import { peopleNames } from "@/lib/people";
import type { Goal } from "@/lib/queries";

type Listed = Omit<Goal, "ownerId" | "earmarks">;

export const goalState = ({ state, overdue }: Listed) => {
  if (state === "achieved") return "Achieved";
  if (state === "abandoned") return "Abandoned";
  return overdue ? "Open, overdue" : "Open";
};

/** What a goal holds and what was spent from it, in each currency. */
export function GoalTotals({ totals }: Pick<Goal, "totals">) {
  if (totals.length === 0) return "Nothing";
  return totals.map((total) => (
    <p key={`${total.currency}:${total.decimals}`}>
      {money(total.held, total)}
      {total.spent !== 0 && `, and ${money(total.spent, total)} spent`}
    </p>
  ));
}

/** How far an open goal is, which is an estimate when it took exchange rates. */
export function GoalProgress({ progress, target }: Pick<Listed, "progress" | "target">) {
  if (progress === undefined) return null;
  if ("missingBecause" in progress) return "No estimate, because there is no exchange rate";
  const { saved, percent, ratesFrom, leftOut } = progress;
  return (
    <>
      <p>
        {percent}%, {money(saved, target)}
      </p>
      {ratesFrom !== undefined && (
        <p>An estimate, with exchange rates from {shownDate(ratesFrom)}</p>
      )}
      {leftOut.length > 0 && <p>Without {leftOut.join(", ")}, for lack of an exchange rate</p>}
    </>
  );
}

export function GoalsTable({
  goals,
  userId,
}: {
  readonly goals: ReadonlyArray<Listed>;
  readonly userId: string;
}) {
  if (goals.length === 0) return <p>There are no goals.</p>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Goal</TableHead>
          <TableHead>Target</TableHead>
          <TableHead>Deadline</TableHead>
          <TableHead>Progress</TableHead>
          <TableHead>Holds</TableHead>
          <TableHead>Shared with</TableHead>
          <TableHead>State</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {goals.map((goal) => (
          <TableRow key={goal.goalId}>
            <TableCell>
              <Link to="/goals/$goalId" params={{ goalId: goal.goalId }}>
                {goal.name}
              </Link>
            </TableCell>
            <TableCell>{money(goal.target.amount, goal.target)}</TableCell>
            <TableCell>{shownDate(goal.deadline)}</TableCell>
            <TableCell>
              <GoalProgress {...goal} />
            </TableCell>
            <TableCell>
              <GoalTotals totals={goal.totals} />
            </TableCell>
            <TableCell>{peopleNames(goal.people, userId)}</TableCell>
            <TableCell>{goalState(goal)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
