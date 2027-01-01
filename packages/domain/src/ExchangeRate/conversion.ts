import type { Currency } from "../Currency.ts";
import type { Unit } from "../perCurrency.ts";
import type { ExchangeRates } from "./ExchangeRates.ts";

/** Whether any of these amounts needs an exchange rate to count in this currency. */
export const needsRate = (amounts: ReadonlyArray<Unit>, to: Unit): boolean =>
  amounts.some(({ currency }) => currency !== to.currency);

interface Conversion<Thing> {
  /** What could be converted, with the factor that turns its amounts into the other unit. */
  readonly converted: ReadonlyArray<Thing & { readonly factor: number }>;
  /** The date of the oldest exchange rate used. Missing when none was. */
  readonly ratesFrom: string | undefined;
  /** The currencies that couldn't be converted. */
  readonly leftOut: ReadonlyArray<Currency>;
}

export const conversion = <Thing extends Unit>(
  amounts: ReadonlyArray<Thing>,
  to: Unit,
  rates: ExchangeRates,
): Conversion<Thing> => {
  const toRate = rates[to.currency];
  const converted = amounts.flatMap((amount) => {
    const scale = 10 ** (to.decimals - amount.decimals);
    if (amount.currency === to.currency) return [{ ...amount, factor: scale, dates: [] }];
    const rate = rates[amount.currency];
    if (rate === undefined || toRate === undefined) return [];
    const factor = (scale * toRate.perEuro) / rate.perEuro;
    return [{ ...amount, factor, dates: [rate.date, toRate.date] }];
  });
  const counted = new Set(converted.map(({ currency }) => currency));
  const [ratesFrom] = converted.flatMap(({ dates }) => dates).sort();
  return {
    converted,
    ratesFrom,
    leftOut: [...new Set(amounts.map(({ currency }) => currency))].filter(
      (currency) => !counted.has(currency),
    ),
  };
};
