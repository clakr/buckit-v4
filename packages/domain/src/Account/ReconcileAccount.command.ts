import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { DateInFuture } from "../DateInFuture.rejection.ts";
import { entryFields, entryInput } from "../Entry.ts";
import { InexactAmount } from "../InexactAmount.rejection.ts";
import { InvalidDate } from "../InvalidDate.rejection.ts";
import { NoteTooLong } from "../NoteTooLong.rejection.ts";
import { Session } from "../Session.middleware.ts";
import { AccountId } from "./Account.id.ts";
import { AccountNotFound } from "./AccountNotFound.rejection.ts";
import { DateBeforeOpening } from "./DateBeforeOpening.rejection.ts";

export class AccountReconciled extends Domain.Event("AccountReconciled", {
  difference: Amount,
  balanceAfter: Amount,
  ...entryFields,
}) {}

export class DatePassed extends Domain.Rejection(
  "DatePassed",
  { date: Schema.String, earliest: Schema.String },
  {
    description:
      "The date has ended everywhere in the world. An account can only be reconciled with what it holds today.",
  },
) {}

export class ReconcileAccount extends Domain.Command(
  "ReconcileAccount",
  {
    middleware: [Session],
    input: {
      accountId: AccountId,
      balance: Schema.Finite.annotate({
        description:
          "What the account really holds right now, as a whole number of the currency's smallest unit: 150050 is PHP 1,500.50. It can be below zero.",
      }),
      date: Schema.String.annotate({ description: "Today's date for the user, as YYYY-MM-DD." }),
      note: entryInput.note,
    },
    events: [AccountReconciled],
    rejects: [
      AccountNotFound,
      InexactAmount,
      InvalidDate,
      DateInFuture,
      DatePassed,
      DateBeforeOpening,
      NoteTooLong,
    ],
  },
  {
    description:
      "Bring an account's balance in line with what it really holds now, by recording the difference. When there is none, it records that the balance was right.",
  },
) {}
