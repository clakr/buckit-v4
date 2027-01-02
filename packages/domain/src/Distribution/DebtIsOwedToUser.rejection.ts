import * as Domain from "@alchemy.run/domain";
import { DebtId } from "../Debt/Debt.id.ts";

export class DebtIsOwedToUser extends Domain.Rejection(
  "DebtIsOwedToUser",
  { debtId: DebtId },
  {
    description:
      "The contact owes this debt, not the user, so the user has nothing to pay on it. What the contact pays back is recorded with pay_debt.",
  },
) {}
