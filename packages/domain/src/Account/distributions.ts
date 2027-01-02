import * as HashMap from "effect/HashMap";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { CalendarDate } from "../CalendarDate.ts";
import type { MoneyDistributed } from "../Distribution/DistributeMoney.command.ts";
import { type Purpose, purposeOf } from "../Purpose.ts";
import { UserId } from "../User.id.ts";
import { DebtSide } from "./debtSide.ts";
import { changeIn, type Earmarks, PastChange, withHeld } from "./earmarks.ts";
import { withParts } from "./parts.ts";

/** What an account remembers of a distribution, or of the reversal of one, which is final. */
export const PastDistribution = Schema.Union([
  Schema.TaggedStruct("Distribution", {
    date: CalendarDate,
    earmarks: Schema.Array(PastChange),
    debts: Schema.Array(DebtSide),
    /** Who made it. Missing when it was the user who opened the account. */
    madeBy: Schema.optionalKey(UserId),
    /** The place of its reversal. */
    reversedBy: Schema.optionalKey(Schema.String),
  }),
  Schema.TaggedStruct("Reversal", {}),
]);

/**
 * An account's distributions, by place. They are apart from its other entries, because they can
 * change any number of buckets and goals and are reversed in their own way.
 */
export const PastDistributions = Schema.HashMap(Schema.String, PastDistribution);
type PastDistributions = typeof PastDistributions.Type;

/** What an account remembers in a place. */
export const pastDistribution = (
  distributions: PastDistributions,
  place: string,
): typeof PastDistribution.Type | undefined =>
  Option.getOrUndefined(HashMap.get(distributions, place));

export const isDistribution = (distributions: PastDistributions, place: string): boolean =>
  HashMap.has(distributions, place);

export const withDistribution = (
  distributions: PastDistributions,
  place: string,
  distribution: typeof PastDistribution.Type,
): PastDistributions => HashMap.set(distributions, place, distribution);

/** What an account remembers of a distribution that it records: the lines that did something. */
export const pastDistributionOf = (
  { date, earmarks, debts, userId }: MoneyDistributed,
  openerId: UserId,
): typeof PastDistribution.Type => ({
  _tag: "Distribution",
  date,
  ...(userId === openerId ? {} : { madeBy: userId }),
  earmarks: earmarks.flatMap((line) =>
    line.amount === 0 ? [] : [changeIn({ ...purposeOf(line), change: line.amount })],
  ),
  debts: debts.flatMap(({ debtId, entryId, amount }) =>
    entryId === undefined ? [] : [{ debtId, entryId, amount }],
  ),
});

/** The distributions once the one in a place was reversed by the entry in another. */
export const withDistributionReversed = (
  distributions: PastDistributions,
  place: string,
  reversedBy: string,
): PastDistributions => {
  const past = pastDistribution(distributions, place);
  const marked =
    past?._tag === "Distribution"
      ? withDistribution(distributions, place, { ...past, reversedBy })
      : distributions;
  return withDistribution(marked, reversedBy, { _tag: "Reversal" });
};

/** What buckets and goals hold once several of them changed. */
export const withAllHeld = (
  earmarks: Earmarks,
  changed: ReadonlyArray<Purpose & { readonly heldAfter: number }>,
): Earmarks => changed.reduce((held, one) => withHeld(held, one, one.heldAfter), earmarks);

/** What the others hold of them then. */
export const withAllParts = (
  account: Parameters<typeof withParts>[0],
  changed: ReadonlyArray<
    Purpose & Pick<Parameters<typeof withParts>[1], "parts"> & { readonly change: number }
  >,
  userId: UserId,
) =>
  changed.reduce(
    (others, { change, parts, ...purpose }) =>
      withParts({ ...account, others }, { purpose, change, parts, userId }),
    account.others,
  );
