import * as Domain from "@alchemy.run/domain";
import { Amount } from "../Amount.ts";
import { entryFields } from "../Entry.ts";
import { Session } from "../Session.middleware.ts";
import { recordMoneyInput, recordMoneyRejects } from "./recordMoney.ts";

export class MoneyInRecorded extends Domain.Event("MoneyInRecorded", {
  amount: Amount,
  balanceAfter: Amount,
  ...entryFields,
}) {}

export class BalanceTooLarge extends Domain.Rejection(
  "BalanceTooLarge",
  { balance: Amount, amount: Amount },
  { description: "The new balance would be too large to be exact." },
) {}

export class RecordMoneyIn extends Domain.Command(
  "RecordMoneyIn",
  {
    middleware: [Session],
    input: recordMoneyInput,
    events: [MoneyInRecorded],
    rejects: [
      ...recordMoneyRejects,
      BalanceTooLarge,
    ],
  },
  { description: "Record money that arrived in an account from outside buckit, such as a salary." },
) {}
