import * as Schema from "effect/Schema";

export const Amount = Schema.Int;

export const isExact = (amount: number): boolean =>
  Number.isInteger(amount) && Math.abs(amount) <= Number.MAX_SAFE_INTEGER;
