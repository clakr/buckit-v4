import * as Domain from "@alchemy.run/domain";
import { Amount } from "../Amount.ts";

export class AccountAmountDiffers extends Domain.Rejection(
  "AccountAmountDiffers",
  { amount: Amount, accountAmount: Amount },
  {
    description:
      "Within one currency, the debt and the account change by the same amount. Record a fee as separate money out.",
  },
) {}
