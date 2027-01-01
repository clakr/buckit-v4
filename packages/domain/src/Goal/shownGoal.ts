import * as Schema from "effect/Schema";
import { AccountId } from "../Account/Account.id.ts";
import type { AccountSummaryState } from "../Account/AccountSummary.view.ts";
import { Amount } from "../Amount.ts";
import { CalendarDate, isAfter } from "../CalendarDate.ts";
import { Currency } from "../Currency.ts";
import { conversion, needsRate } from "../ExchangeRate/conversion.ts";
import type { ExchangeRates } from "../ExchangeRate/ExchangeRates.ts";
import { perCurrency, sumOf, Total, unitFields } from "../perCurrency.ts";
import { OwnedGoal } from "./OwnedGoals.view.ts";

type Accounts = ReadonlyArray<typeof AccountSummaryState.Type>;
type Owned = typeof OwnedGoal.Type;

const GoalTotal = Schema.Struct({
  ...unitFields,
  held: Total.annotate({ description: "What is set aside for the goal now." }),
  spent: Total.annotate({ description: "What was spent from the goal." }),
});

const Progress = Schema.Union([
  Schema.Struct({
    saved: Total.annotate({
      description: "What the goal holds and what was spent from it, in the target's currency.",
    }),
    percent: Schema.Int.annotate({
      description: "How much of the target that is, rounded down. It can pass 100.",
    }),
    ratesFrom: Schema.optionalKey(CalendarDate).annotate({
      description:
        "The date of the oldest exchange rate used. Left out when all the money is in the target's currency, and the progress is exact.",
    }),
    leftOut: Schema.Array(Currency).annotate({
      description: "The currencies that are not counted here, because there is no exchange rate.",
    }),
  }),
  Schema.Struct({
    missingBecause: Schema.Literal("noRates").annotate({
      description: "There is no exchange rate to convert any of the money with.",
    }),
  }),
]);

/** A goal as a user reads it, with the real amounts beside its progress. */
export const ShownGoal = Schema.Struct({
  ...OwnedGoal.fields,
  overdue: Schema.Boolean.annotate({
    description: "Whether the goal is open and its deadline has passed.",
  }),
  totals: Schema.Array(GoalTotal).annotate({
    description: "The real amounts in each currency.",
  }),
  progress: Schema.optionalKey(Progress).annotate({
    description:
      "How far an open goal is towards its target. With ratesFrom it is an estimate: say so, give that date, and give the real amounts in totals too. Reaching 100 doesn't make a goal achieved: only the user decides that.",
  }),
  earmarks: Schema.Array(
    Schema.Struct({
      accountId: AccountId,
      accountName: Schema.String,
      ...unitFields,
      amount: Amount,
    }),
  ).annotate({ description: "What the goal holds in each account." }),
});

const totalsOf = ({ goalId }: Owned, accounts: Accounts) =>
  perCurrency(
    accounts.flatMap(({ currency, decimals, earmarks, spent = [] }) => {
      const ofGoal = (one: { readonly goalId?: string }) => one.goalId === goalId;
      const inAccount = {
        currency,
        decimals,
        held: earmarks.find(ofGoal)?.amount ?? 0,
        spent: spent.find(ofGoal)?.amount ?? 0,
      };
      return inAccount.held === 0 && inAccount.spent === 0 ? [] : [inAccount];
    }),
  ).map(({ currency, decimals, things }) => ({
    currency,
    decimals,
    held: sumOf(things.map(({ held }) => held)),
    spent: sumOf(things.map(({ spent }) => spent)),
  }));

/** Whether the progress of any of these goals needs an exchange rate. */
export const goalsNeedRates = (goals: ReadonlyArray<Owned>, accounts: Accounts): boolean =>
  goals.some((goal) => goal.state === "open" && needsRate(totalsOf(goal, accounts), goal.target));

/** Rounded down, unless it is a whole number that converting left a hair below itself. */
const roundedDown = (amount: number) => Math.floor(amount * (1 + 8 * Number.EPSILON));

const progressOf = (
  target: Owned["target"],
  totals: ReadonlyArray<typeof GoalTotal.Type>,
  rates: ExchangeRates,
): typeof Progress.Type => {
  const { converted, ratesFrom, leftOut } = conversion(totals, target, rates);
  if (converted.length === 0 && totals.length > 0) return { missingBecause: "noRates" };
  const saved = roundedDown(
    sumOf(converted.map(({ held, spent, factor }) => (held + spent) * factor)),
  );
  return {
    saved,
    percent: Math.floor((saved * 100) / target.amount),
    ...(ratesFrom === undefined ? {} : { ratesFrom }),
    leftOut,
  };
};

export const shownGoal = (
  goal: Owned,
  accounts: Accounts,
  { earliestToday, rates }: { readonly earliestToday: string; readonly rates: ExchangeRates },
): typeof ShownGoal.Type => {
  const totals = totalsOf(goal, accounts);
  const open = goal.state === "open";
  return {
    ...goal,
    overdue: open && isAfter(earliestToday, goal.deadline),
    totals,
    ...(open ? { progress: progressOf(goal.target, totals, rates) } : {}),
    earmarks: accounts.flatMap(({ accountId, name, currency, decimals, earmarks }) =>
      earmarks
        .filter(({ goalId }) => goalId === goal.goalId)
        .map(({ amount }) => ({ accountId, accountName: name, currency, decimals, amount })),
    ),
  };
};

/** Whether a goal is still listed: until it is abandoned, or achieved and empty. */
export const isListed = ({ state, earmarks }: typeof ShownGoal.Type): boolean =>
  state === "open" || (state === "achieved" && earmarks.length > 0);
