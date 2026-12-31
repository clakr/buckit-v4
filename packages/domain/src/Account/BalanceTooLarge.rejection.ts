import * as Domain from "@alchemy.run/domain";
import { Amount } from "../Amount.ts";

export class BalanceTooLarge extends Domain.Rejection(
  "BalanceTooLarge",
  { balance: Amount, amount: Amount },
  { description: "The new balance would be too large to be exact." },
) {}
