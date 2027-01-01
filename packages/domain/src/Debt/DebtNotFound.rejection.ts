import * as Domain from "@alchemy.run/domain";
import { DebtId } from "./Debt.id.ts";

export class DebtNotFound extends Domain.Rejection(
  "DebtNotFound",
  { debtId: DebtId },
  { description: "The user has no debt with this ID." },
) {}
