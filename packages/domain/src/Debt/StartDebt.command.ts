import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { MoneyInRecorded } from "../Account/RecordMoneyIn.command.ts";
import { MoneyOutRecorded } from "../Account/RecordMoneyOut.command.ts";
import { Amount } from "../Amount.ts";
import { ContactId } from "../Contact/Contact.id.ts";
import { ContactNotFound } from "../Contact/ContactNotFound.rejection.ts";
import { entryFields, entryInput } from "../Entry.ts";
import { unitFields } from "../perCurrency.ts";
import { PurposeAccess } from "../PurposeAccess.middleware.ts";
import { Session } from "../Session.middleware.ts";
import { UnknownCurrency } from "../UnknownCurrency.rejection.ts";
import { UserId } from "../User.id.ts";
import { UserTimeZone } from "../UserTimeZone.middleware.ts";
import { DebtId } from "./Debt.id.ts";
import {
  accountFields,
  debtAmountInput,
  debtMoneyRejects,
  debtMoneyReply,
  Direction,
  ThroughAccount,
} from "./debtFields.ts";

export class DebtStarted extends Domain.Event("DebtStarted", {
  /** For the reply, which sees only events. */
  debtId: DebtId,
  ownerId: UserId,
  contactId: ContactId,
  direction: Direction,
  amount: Amount,
  ...unitFields,
  ...accountFields,
  ...entryFields,
}) {}

export class InvalidDebtId extends Domain.Rejection(
  "InvalidDebtId",
  { debtId: DebtId },
  { description: "A debt ID must be a UUID, in lowercase." },
) {}

export class DebtAlreadyExists extends Domain.Rejection(
  "DebtAlreadyExists",
  { debtId: DebtId },
  { description: "A debt with this ID already exists." },
) {}

export class StartDebt extends Domain.Command(
  "StartDebt",
  {
    middleware: [Session, UserTimeZone, PurposeAccess],
    input: {
      debtId: DebtId.annotate({
        description: "A new lowercase UUID for the debt. Send the same one again when retrying.",
      }),
      contactId: ContactId,
      direction: Direction,
      amount: debtAmountInput,
      currency: Schema.String.annotate({
        description: "The currency the debt is in, as an ISO 4217 code, such as PHP.",
      }),
      account: Schema.optionalKey(ThroughAccount).annotate({
        description:
          "The account the money left when the user lent it, or arrived in when they borrowed it. Left out for a debt that no account was part of, such as one from before buckit or a dinner someone else paid for.",
      }),
      ...entryInput,
    },
    events: [DebtStarted, MoneyInRecorded, MoneyOutRecorded],
    rejects: [
      InvalidDebtId,
      DebtAlreadyExists,
      ContactNotFound,
      UnknownCurrency,
      ...debtMoneyRejects,
    ],
    reply: debtMoneyReply,
  },
  {
    description:
      "Record a new debt: one loan between the user and a contact, in one currency. Lending more to the same contact is another debt. Through an account, lending is money out of it, which can name a bucket or goal, and borrowing is money in to it. Lending that exceeds unallocated funds is still recorded, and leaves the account over-earmarked: ask the user which earmarks to release.",
  },
) {}
