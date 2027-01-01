import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { DebtId } from "../Debt/Debt.id.ts";
import { EntryId } from "./Entry.id.ts";

/** The entry of a debt that was recorded together with an account's. */
export const DebtSide = Schema.Struct({
  debtId: DebtId,
  entryId: EntryId,
  amount: Amount.annotate({
    description:
      "That entry's own amount, in the smallest unit of the debt's currency. Between currencies, the two amounts give the rate.",
  }),
});
