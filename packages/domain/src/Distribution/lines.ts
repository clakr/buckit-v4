import * as Schema from "effect/Schema";
import { EntryId } from "../Account/Entry.id.ts";
import { Amount, isExact, whole } from "../Amount.ts";
import type { BucketId } from "../Bucket/Bucket.id.ts";
import { DebtId } from "../Debt/Debt.id.ts";
import type { GoalId } from "../Goal/Goal.id.ts";
import { NotOnePurpose } from "../NotOnePurpose.rejection.ts";
import { sumOf } from "../perCurrency.ts";
import {
  isNoPurpose,
  isTwoPurposes,
  type Purpose,
  purposeFields,
  purposeKey,
  purposeOf,
} from "../Purpose.ts";
import { LineAmountInvalid } from "./LineAmountInvalid.rejection.ts";
import { LineRepeated } from "./LineRepeated.rejection.ts";
import { NotAmountOrPercent } from "./NotAmountOrPercent.rejection.ts";
import { NothingToDistribute } from "./NothingToDistribute.rejection.ts";
import { PercentagesTooHigh } from "./PercentagesTooHigh.rejection.ts";
import { PercentInvalid } from "./PercentInvalid.rejection.ts";

/** How much of the full amount a line takes: one of the two. */
const sizeFields = {
  amount: Schema.optionalKey(Schema.Finite).annotate({
    description:
      "A whole number of the currency's smallest unit, above zero: 150050 is PHP 1,500.50. Give either this or a percent.",
  }),
  percent: Schema.optionalKey(Schema.Finite).annotate({
    description:
      "A percentage of the full amount, not of what other lines leave: above 0, up to 100, with two decimals at most. 12.5 is 12.5%. What it comes to is rounded down.",
  }),
};

export const EarmarkLine = Schema.Struct({ ...purposeFields, ...sizeFields });
export const DebtLine = Schema.Struct({ debtId: DebtId, ...sizeFields });

/** What a distribution sets aside and pays, each line for one bucket, goal or debt. */
export const linesFields = {
  earmarks: Schema.Array(EarmarkLine).annotate({
    description: "What to set aside, a line for each bucket or goal.",
  }),
  debts: Schema.Array(DebtLine).annotate({
    description:
      "What to pay back, a line for each debt that the user owes, in the currency of the money.",
  }),
};

export const Lines = Schema.Struct(linesFields);
export type Lines = typeof Lines.Type;

interface LineSize {
  readonly amount?: number | undefined;
  readonly percent?: number | undefined;
}

const hundredthsOf = (percent: number): number => Math.round(percent * 100);

const isPercent = (percent: number): boolean =>
  percent > 0 && percent <= 100 && hundredthsOf(percent) / 100 === percent;

/** Why these can't be the lines of a distribution or a plan, whatever the full amount is. */
const linesRefusal = ({ earmarks, debts }: Lines) => {
  const sizes: ReadonlyArray<LineSize> = [...earmarks, ...debts];
  if (sizes.length === 0) return new NothingToDistribute();
  if (earmarks.some((line) => isNoPurpose(line) || isTwoPurposes(line))) return new NotOnePurpose();
  for (const { amount, percent } of sizes) {
    if ((amount === undefined) === (percent === undefined)) return new NotAmountOrPercent();
    if (amount !== undefined && !(isExact(amount) && amount > 0)) {
      return new LineAmountInvalid({ amount });
    }
    if (percent !== undefined && !isPercent(percent)) return new PercentInvalid({ percent });
  }
  const named = [
    ...earmarks.map((line) => ({ key: purposeKey(line), id: line.bucketId ?? line.goalId ?? "" })),
    ...debts.map(({ debtId }) => ({ key: `debt:${debtId}`, id: debtId })),
  ];
  const repeated = named.find(
    ({ key }, place) => named.findIndex((other) => other.key === key) !== place,
  );
  if (repeated !== undefined) return new LineRepeated({ id: repeated.id });
  const hundredths = sumOf(sizes.map(({ percent = 0 }) => hundredthsOf(percent)));
  return hundredths > 10_000 ? new PercentagesTooHigh({ percent: hundredths / 100 }) : undefined;
};

// Two questions, because the prover takes the answers over without looking inside. It can branch on
// the first and pass on the second, but can't tell whether a refusal it doesn't look at is there.
export const areLines = (lines: Lines): boolean => linesRefusal(lines) === undefined;
export const whyNotLines = (lines: Lines) => {
  const refusal = linesRefusal(lines);
  if (refusal === undefined) throw new Error("There is nothing wrong with these lines");
  return refusal;
};

/** What a line comes to. Through BigInt, because the product can pass the largest exact number. */
export const amountOfLine = ({ amount, percent = 0 }: LineSize, full: number): number =>
  amount === undefined
    ? Number((BigInt(full) * BigInt(hundredthsOf(percent))) / 10_000n)
    : whole(amount);

/** What a line of a distribution keeps of how it was asked for. */
export const percentOf = ({ percent }: LineSize): { readonly percent?: number } =>
  percent === undefined ? {} : { percent };

/** A line without whatever else it came with. */
const sizeOf = ({ amount, percent }: LineSize) =>
  percent === undefined ? (amount === undefined ? {} : { amount }) : { percent };

/** The lines alone, as a plan keeps them. */
export const earmarkLinesOf = ({ earmarks }: Lines): Lines["earmarks"] =>
  earmarks.map((line) => ({ ...purposeOf(line), ...sizeOf(line) }));
export const debtLinesOf = ({ debts }: Lines): Lines["debts"] =>
  debts.map((line) => ({ debtId: line.debtId, ...sizeOf(line) }));

const sizeText = ({ amount, percent }: LineSize) =>
  percent === undefined ? String(amount) : `${percent}%`;

/** Lines as one text, to tell whether two requests asked for the same. */
export const linesText = ({
  earmarks,
  debts,
}: {
  readonly earmarks: ReadonlyArray<Purpose & LineSize>;
  readonly debts: ReadonlyArray<LineSize & { readonly debtId: DebtId }>;
}): string =>
  [
    ...earmarks.map((line) => `${purposeKey(line)}=${sizeText(line)}`),
    ...debts.map((line) => `debt:${line.debtId}=${sizeText(line)}`),
  ].join(" ");

/** What a decision reads for lines: each bucket, goal and debt they name, once. */
export const bucketsNamedBy = ({ earmarks }: Lines): ReadonlyArray<BucketId> => [
  ...new Set(earmarks.flatMap(({ bucketId }) => (bucketId === undefined ? [] : [bucketId]))),
];
export const goalsNamedBy = ({ earmarks }: Lines): ReadonlyArray<GoalId> => [
  ...new Set(earmarks.flatMap(({ goalId }) => (goalId === undefined ? [] : [goalId]))),
];
export const debtsNamedBy = ({ debts }: Lines): ReadonlyArray<DebtId> => [
  ...new Set(debts.map(({ debtId }) => debtId)),
];

export const percentTaken = Schema.optionalKey(Schema.Finite).annotate({
  description: "The percentage of the full amount it was asked as. Left out for a fixed amount.",
});

/** An earmark that a distribution made. */
export const DistributedEarmark = Schema.Struct({
  ...purposeFields,
  percent: percentTaken,
  amount: Amount,
  heldAfter: Amount,
});

/** What a distribution paid on a debt. */
export const DistributedPayment = Schema.Struct({
  debtId: DebtId,
  percent: percentTaken,
  amount: Amount.annotate({
    description:
      "What was paid. Zero when the debt was already settled, and then `asked` is there too, or when its percentage came to nothing.",
  }),
  asked: Schema.optionalKey(Amount).annotate({
    description:
      "What the plan would have paid, when less was outstanding. The difference stayed unallocated.",
  }),
  entryId: Schema.optionalKey(EntryId).annotate({
    description: "The debt's own entry. Left out when nothing was paid.",
  }),
});
