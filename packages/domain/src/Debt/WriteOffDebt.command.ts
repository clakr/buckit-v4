import * as Domain from "@alchemy.run/domain";
import { Amount } from "../Amount.ts";
import { DateInFuture } from "../DateInFuture.rejection.ts";
import { entryFields, entryInput } from "../Entry.ts";
import { InvalidDate } from "../InvalidDate.rejection.ts";
import { NoteTooLong } from "../NoteTooLong.rejection.ts";
import { Session } from "../Session.middleware.ts";
import { UserId } from "../User.id.ts";
import { UserTimeZone } from "../UserTimeZone.middleware.ts";
import { DateBeforeDebt } from "./DateBeforeDebt.rejection.ts";
import { DebtId } from "./Debt.id.ts";
import { DebtIsSettled } from "./DebtIsSettled.rejection.ts";
import { DebtNotFound } from "./DebtNotFound.rejection.ts";

export class DebtWrittenOff extends Domain.Event("DebtWrittenOff", {
  ownerId: UserId,
  /** What was still outstanding. */
  amount: Amount,
  ...entryFields,
}) {}

export class WriteOffDebt extends Domain.Command(
  "WriteOffDebt",
  {
    middleware: [Session, UserTimeZone],
    input: { debtId: DebtId, ...entryInput },
    events: [DebtWrittenOff],
    rejects: [DebtNotFound, DebtIsSettled, InvalidDate, DateInFuture, NoteTooLong, DateBeforeDebt],
  },
  {
    description:
      "End all that is outstanding on a debt without a payment, because it will never be paid. No account changes. The debt is then settled.",
  },
) {}
