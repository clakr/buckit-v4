import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { BucketIsClosed } from "../Bucket/BucketIsClosed.rejection.ts";
import { entryFields } from "../Entry.ts";
import { GoalIsAbandoned } from "../Goal/GoalIsAbandoned.rejection.ts";
import { NotOnePurpose } from "../NotOnePurpose.rejection.ts";
import { purposeFields } from "../Purpose.ts";
import { PurposeAccess } from "../PurposeAccess.middleware.ts";
import { Session } from "../Session.middleware.ts";
import { UserTimeZone } from "../UserTimeZone.middleware.ts";
import { Covered } from "./covered.ts";
import { DebtSide } from "./debtSide.ts";
import { EarmarkOutcome } from "./earmarks.ts";
import { recordMoneyInput, recordMoneyRejects } from "./recordMoney.ts";

export class MoneyOutRecorded extends Domain.Event("MoneyOutRecorded", {
  amount: Amount,
  balanceAfter: Amount,
  /** What it took from the bucket or goal it names, when that held something in the account. */
  earmark: Schema.optionalKey(EarmarkOutcome),
  /** When it lent, borrowed or paid back money, the debt's own entry. */
  debt: Schema.optionalKey(DebtSide),
  ...entryFields,
}) {}

export class BalanceExceeded extends Domain.Rejection(
  "BalanceExceeded",
  { balance: Amount, amount: Amount },
  {
    description:
      "The account holds less than the amount. Its balance is returned, in the currency's smallest unit.",
  },
) {}

export class RecordMoneyOut extends Domain.Command(
  "RecordMoneyOut",
  {
    middleware: [Session, UserTimeZone, PurposeAccess],
    input: {
      ...recordMoneyInput,
      ...purposeFields,
    },
    events: [MoneyOutRecorded],
    rejects: [
      ...recordMoneyRejects,
      BalanceExceeded,
      NotOnePurpose,
      BucketIsClosed,
      GoalIsAbandoned,
    ],
    reply: Covered.fields,
  },
  {
    description:
      "Record money that left an account to somewhere outside buckit, such as a purchase. It can name the bucket or goal it was for, which then holds that much less in the account. What that doesn't hold there comes from unallocated funds, as does everything when neither is named, or when it is a closed bucket or an abandoned goal that was never used in this account. In a shared account, a bucket or goal that the user is on covers it with everything it holds there, first with what the user set aside. What was spent from a goal still counts towards its progress. Money out that exceeds unallocated funds is still recorded, and leaves the account over-earmarked: ask the user which earmarks to release.",
  },
) {}
