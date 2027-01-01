import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import type { EarmarkChange } from "./earmarks.ts";

/** Where money out came from. */
export const Covered = Schema.Struct({
  fromBucket: Amount.annotate({
    description: "How much of the amount came from what the bucket held in this account.",
  }),
  fromGoal: Schema.optionalKey(Amount).annotate({
    description:
      "How much of the amount came from what the goal held in this account. Left out when no goal was named, or when it held nothing here.",
  }),
  fromUnallocated: Amount.annotate({
    description: "How much of the amount came from unallocated funds.",
  }),
});

export const coveredFrom = ({
  amount,
  earmark,
}: {
  readonly amount: number;
  readonly earmark?: typeof EarmarkChange.Type;
}): typeof Covered.Type => {
  const change = earmark?.change ?? 0;
  const fromUnallocated = amount + change;
  return earmark?.goalId === undefined
    ? { fromBucket: 0 - change, fromUnallocated }
    : { fromBucket: 0, fromGoal: 0 - change, fromUnallocated };
};
