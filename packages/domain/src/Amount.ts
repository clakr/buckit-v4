import * as Schema from "effect/Schema";

export const Amount = Schema.Int;

export const isExact = (amount: number): boolean =>
  Number.isInteger(amount) &&
  amount >= Number.MIN_SAFE_INTEGER &&
  amount <= Number.MAX_SAFE_INTEGER;
