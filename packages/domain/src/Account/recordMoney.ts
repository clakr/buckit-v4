import * as Schema from "effect/Schema";
import { AmountNotPositive } from "../AmountNotPositive.rejection.ts";
import { DateInFuture } from "../DateInFuture.rejection.ts";
import { entryInput } from "../Entry.ts";
import { InexactAmount } from "../InexactAmount.rejection.ts";
import { InvalidDate } from "../InvalidDate.rejection.ts";
import { NoteTooLong } from "../NoteTooLong.rejection.ts";
import { AccountId } from "./Account.id.ts";
import { AccountIsClosed } from "./AccountIsClosed.rejection.ts";
import { AccountNotFound } from "./AccountNotFound.rejection.ts";
import { DateBeforeOpening } from "./DateBeforeOpening.rejection.ts";

/** What money in, money out, earmarks, earmark moves and releases all ask for. */
export const recordMoneyInput = {
  accountId: AccountId,
  amount: Schema.Finite.annotate({
    description:
      "A whole number of the currency's smallest unit, above zero: 150050 is PHP 1,500.50.",
  }),
  ...entryInput,
};

/** What money in, money out, transfers, earmarks, earmark moves and releases are all refused for. */
export const recordMoneyRejects = [
  AccountNotFound,
  AccountIsClosed,
  InexactAmount,
  AmountNotPositive,
  InvalidDate,
  DateInFuture,
  NoteTooLong,
  DateBeforeOpening,
] as const;
