import * as Domain from "@alchemy.run/domain";
import { Currency } from "../Currency.ts";

export class AccountAmountMissing extends Domain.Rejection(
  "AccountAmountMissing",
  { debtCurrency: Currency, accountCurrency: Currency },
  {
    description:
      "The debt and the account have different currencies, or count one currency in different smallest units, so the amount in the account is needed too. Ask the user for it: buckit never works it out from a rate.",
  },
) {}
