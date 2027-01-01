import * as Schema from "effect/Schema";
import { CalendarDate } from "../CalendarDate.ts";
import { Currency } from "../Currency.ts";
import type { ExchangeRates } from "../ExchangeRate/ExchangeRates.ts";
import { sumOf, Total, type Unit, unitFields } from "../perCurrency.ts";

const Estimate = Schema.Struct({
  ...unitFields,
  balance: Total,
  unallocated: Total,
  ratesFrom: Schema.optionalKey(CalendarDate).annotate({
    description:
      "The date of the oldest exchange rate used. Left out when all the money is in the home currency.",
  }),
  leftOut: Schema.Array(Currency).annotate({
    description:
      "The currencies whose totals are not counted here, because they or the home currency have no exchange rate.",
  }),
});

const NoEstimate = Schema.Struct({
  missingBecause: Schema.Literals(["noHomeCurrency", "noRates"]).annotate({
    description:
      "noHomeCurrency: the user hasn't set one yet. noRates: there is no exchange rate to convert any of the money with.",
  }),
});

export const EstimatedTotal = Schema.Union([Estimate, NoEstimate]).annotate({
  description:
    "An estimate, not a real amount: every currency's total converted to the home currency at the latest exchange rates, and added up. Always say that it is an estimate and give the date of its rates. When there is none, it says why.",
});

interface RealTotal extends Unit {
  readonly balance: number;
  readonly unallocated: number;
}

/** Whether any of the totals needs an exchange rate to count towards the estimate. */
export const needsRates = (totals: ReadonlyArray<RealTotal>, homeCurrency: Unit | null): boolean =>
  homeCurrency !== null && totals.some(({ currency }) => currency !== homeCurrency.currency);

export const estimatedTotal = (
  totals: ReadonlyArray<RealTotal>,
  homeCurrency: Unit | null,
  rates: ExchangeRates,
): typeof EstimatedTotal.Type => {
  if (homeCurrency === null) return { missingBecause: "noHomeCurrency" };
  const homeRate = rates[homeCurrency.currency];
  const converted = totals.flatMap((total) => {
    const scale = 10 ** (homeCurrency.decimals - total.decimals);
    if (total.currency === homeCurrency.currency) return [{ ...total, factor: scale, dates: [] }];
    const rate = rates[total.currency];
    if (rate === undefined || homeRate === undefined) return [];
    const factor = (scale * homeRate.perEuro) / rate.perEuro;
    return [{ ...total, factor, dates: [rate.date, homeRate.date] }];
  });
  if (converted.length === 0 && totals.length > 0) return { missingBecause: "noRates" };
  const counted = new Set(converted.map(({ currency }) => currency));
  const [ratesFrom] = converted.flatMap(({ dates }) => dates).sort();
  return {
    currency: homeCurrency.currency,
    decimals: homeCurrency.decimals,
    balance: Math.round(sumOf(converted.map(({ balance, factor }) => balance * factor))),
    unallocated: Math.round(
      sumOf(converted.map(({ unallocated, factor }) => unallocated * factor)),
    ),
    ...(ratesFrom === undefined ? {} : { ratesFrom }),
    leftOut: [...new Set(totals.map(({ currency }) => currency))].filter(
      (currency) => !counted.has(currency),
    ),
  };
};
