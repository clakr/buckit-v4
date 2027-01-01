import * as Schema from "effect/Schema";
import { Currency } from "./Currency.ts";

/** The unit that amounts are in. */
export const unitFields = { currency: Currency, decimals: Schema.Int };

export interface Unit {
  readonly currency: Currency;
  readonly decimals: number;
}

/** Whether an amount means the same in both units. A currency's decimals can change over time. */
export const countAlike = (one: Unit, other: Unit): boolean =>
  one.currency === other.currency && one.decimals === other.decimals;

/** Several accounts together can hold more than is exact, and must stay readable. */
export const Total = Schema.Finite;

/**
 * Things grouped by their currency, in alphabetical order. An account keeps the decimals its
 * currency had when it opened, and only like amounts add up, so other decimals are another group.
 */
export const perCurrency = <Thing extends Unit>(things: ReadonlyArray<Thing>) => {
  const groups = new Map<string, Unit & { readonly things: Array<Thing> }>();
  for (const thing of things) {
    const { currency, decimals } = thing;
    const unit = `${currency}:${decimals}`;
    const group = groups.get(unit) ?? { currency, decimals, things: [] };
    group.things.push(thing);
    groups.set(unit, group);
  }
  return [...groups.values()].sort((a, b) => a.currency.localeCompare(b.currency, "en"));
};

export const sumOf = (amounts: ReadonlyArray<number>): number =>
  amounts.reduce((total, amount) => total + amount, 0);
