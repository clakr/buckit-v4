import { isExact } from "./Amount.ts";
import { AmountNotPositive } from "./AmountNotPositive.rejection.ts";
import { InexactAmount } from "./InexactAmount.rejection.ts";

/** Why an amount of money can't be recorded. */
export const amountRefusal = (amount: number) => {
  if (!isExact(amount)) return new InexactAmount({ amount });
  return amount <= 0 ? new AmountNotPositive({ amount }) : undefined;
};
