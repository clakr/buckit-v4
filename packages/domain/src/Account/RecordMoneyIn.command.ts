import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { entryFields } from "../Entry.ts";
import { Session } from "../Session.middleware.ts";
import { UserTimeZone } from "../UserTimeZone.middleware.ts";
import { BalanceTooLarge } from "./BalanceTooLarge.rejection.ts";
import { DebtSide } from "./debtSide.ts";
import { recordMoneyInput, recordMoneyRejects } from "./recordMoney.ts";

export class MoneyInRecorded extends Domain.Event("MoneyInRecorded", {
  amount: Amount,
  balanceAfter: Amount,
  /** When it lent, borrowed or paid back money, the debt's own entry. */
  debt: Schema.optionalKey(DebtSide),
  ...entryFields,
}) {}

export class RecordMoneyIn extends Domain.Command(
  "RecordMoneyIn",
  {
    middleware: [Session, UserTimeZone],
    input: recordMoneyInput,
    events: [MoneyInRecorded],
    rejects: [...recordMoneyRejects, BalanceTooLarge],
  },
  { description: "Record money that arrived in an account from outside buckit, such as a salary." },
) {}
