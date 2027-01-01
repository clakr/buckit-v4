import * as Domain from "@alchemy.run/domain";
import { DebtId } from "./Debt.id.ts";

export class DebtIsSettled extends Domain.Rejection(
  "DebtIsSettled",
  { debtId: DebtId },
  {
    description:
      "Nothing is outstanding on this debt, so there is nothing to pay or write off. Reversing a payment or a write-off opens it again.",
  },
) {}
