import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { BlankName } from "../BlankName.rejection.ts";
import { Currency } from "../Currency.ts";
import { DateInFuture } from "../DateInFuture.rejection.ts";
import { entryFields, entryInput } from "../Entry.ts";
import { InexactAmount } from "../InexactAmount.rejection.ts";
import { InvalidDate } from "../InvalidDate.rejection.ts";
import { NameTooLong } from "../NameTooLong.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { NoteTooLong } from "../NoteTooLong.rejection.ts";
import { recordedReply } from "../recorded.ts";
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

export class NegativeOpeningBalance extends Domain.Rejection(
  "NegativeOpeningBalance",
  { openingBalance: Amount },
  { description: "An opening balance can be zero but not negative." },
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
      note: entryInput.note,
    },
    events: [AccountOpened, AccountNameClaimed],
    rejects: [
      NotOwner,
      InvalidAccountId,
      AccountAlreadyOpen,
      BlankName,
      NameTooLong,
      AccountNameTaken,
      UnknownCurrency,
      InexactAmount,
      NegativeOpeningBalance,
      InvalidDate,
      DateInFuture,
      NoteTooLong,
    ],
    reply: recordedReply,
  },
  { description: "Open an account with the balance it already holds." },
) {}
