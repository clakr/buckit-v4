import * as Domain from "@alchemy.run/domain";
import { Currency } from "../Currency.ts";
import { DebtId } from "../Debt/Debt.id.ts";

export class DebtCurrencyDiffers extends Domain.Rejection(
  "DebtCurrencyDiffers",
  { debtId: DebtId, debtCurrency: Currency, currency: Currency },
  {
    description:
      "The debt has another currency than the money, or counts it in another smallest unit, so what a line pays on it can't be worked out. Pay it with pay_debt, which takes both real amounts.",
  },
) {}
