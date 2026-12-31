import * as Domain from "@alchemy.run/domain";
import { Amount } from "../Amount.ts";
import { entryFields } from "../Entry.ts";
import { Session } from "../Session.middleware.ts";
import { recordMoneyInput, recordMoneyRejects } from "./recordMoney.ts";

export class MoneyOutRecorded extends Domain.Event("MoneyOutRecorded", {
  amount: Amount,
  balanceAfter: Amount,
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
    middleware: [Session],
    input: recordMoneyInput,
    events: [MoneyOutRecorded],
    rejects: [
      ...recordMoneyRejects,
      BalanceExceeded,
    ],
  },
  { description: "Record money that left an account to somewhere outside buckit, such as a purchase." },
) {}
