import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { Currency } from "../Currency.ts";
import { entryFields } from "../Entry.ts";
import { Session } from "../Session.middleware.ts";
import { UserId } from "../User.id.ts";
import { AccountId } from "./Account.id.ts";

export class AccountOpened extends Domain.Event("AccountOpened", {
  ownerId: UserId,
  name: Schema.String,
  currency: Currency,
  decimals: Schema.Int,
  openingBalance: Amount,
  ...entryFields,
}) {}

export class AccountNameClaimed extends Domain.Event("AccountNameClaimed", {
  accountId: AccountId,
}) {}

export class NotOwner extends Domain.Rejection(
  "NotOwner",
  {},
  { description: "A user can only open their own accounts." },
) {}

export class InvalidAccountId extends Domain.Rejection(
  "InvalidAccountId",
  { accountId: AccountId },
  { description: "An account ID must be a UUID, in lowercase." },
) {}

export class AccountAlreadyOpen extends Domain.Rejection(
  "AccountAlreadyOpen",
  { accountId: AccountId },
  { description: "An account with this ID already exists." },
) {}

export class BlankAccountName extends Domain.Rejection(
  "BlankAccountName",
  {},
  { description: "An account needs a name." },
) {}

export class AccountNameTooLong extends Domain.Rejection(
  "AccountNameTooLong",
  { longest: Schema.Int },
  { description: "An account name can't have more characters than the longest allowed." },
) {}

export class AccountNameTaken extends Domain.Rejection(
  "AccountNameTaken",
  { accountId: AccountId },
  {
    description:
      "Another of the user's open accounts has this name, ignoring case and spacing. Its ID is returned.",
  },
) {}

export class UnknownCurrency extends Domain.Rejection(
  "UnknownCurrency",
  { currency: Schema.String },
  { description: "The currency must be the uppercase ISO 4217 code of a current currency." },
) {}

export class InexactAmount extends Domain.Rejection(
  "InexactAmount",
  { amount: Schema.Finite },
  {
    description:
      "An amount must be a whole number of the currency's smallest unit, and small enough to be exact.",
  },
) {}

export class NegativeOpeningBalance extends Domain.Rejection(
  "NegativeOpeningBalance",
  { openingBalance: Amount },
  { description: "An opening balance can be zero but not negative." },
) {}

export class InvalidDate extends Domain.Rejection(
  "InvalidDate",
  { date: Schema.String },
  { description: "A date must be a real calendar date, written as YYYY-MM-DD." },
) {}

export class DateInFuture extends Domain.Rejection(
  "DateInFuture",
  { date: Schema.String, latest: Schema.String },
  { description: "The date has not started anywhere in the world yet." },
) {}

export class OpenAccount extends Domain.Command(
  "OpenAccount",
  {
    middleware: [Session],
    input: {
      accountId: AccountId.annotate({
        description: "A new lowercase UUID for the account. Send the same one again when retrying.",
      }),
      ownerId: UserId.annotate({ description: "The ID of the user opening the account." }),
      name: Schema.String,
      currency: Schema.String.annotate({ description: "An ISO 4217 code, such as PHP." }),
      openingBalance: Schema.Finite.annotate({
        description: "A whole number of the currency's smallest unit: 150050 is PHP 1,500.50.",
      }),
      date: Schema.String.annotate({
        description: "The date the opening balance applies to, as YYYY-MM-DD.",
      }),
      note: Schema.optionalKey(Schema.String),
    },
    events: [AccountOpened, AccountNameClaimed],
    rejects: [
      NotOwner,
      InvalidAccountId,
      AccountAlreadyOpen,
      BlankAccountName,
      AccountNameTooLong,
      AccountNameTaken,
      UnknownCurrency,
      InexactAmount,
      NegativeOpeningBalance,
      InvalidDate,
      DateInFuture,
    ],
  },
  { description: "Open an account with the balance it already holds." },
) {}
