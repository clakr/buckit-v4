import * as Domain from "@alchemy.run/domain";
import { Currency } from "../Currency.ts";

export class PlanCurrencyDiffers extends Domain.Rejection(
  "PlanCurrencyDiffers",
  { planCurrency: Currency, accountCurrency: Currency },
  {
    description:
      "A plan applies only to money in its own currency, and the account has another one, or counts it in another smallest unit.",
  },
) {}
