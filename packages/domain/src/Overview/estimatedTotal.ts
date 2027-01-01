import * as Schema from "effect/Schema";
import { CalendarDate } from "../CalendarDate.ts";
import { Currency } from "../Currency.ts";
import { conversion, needsRate } from "../ExchangeRate/conversion.ts";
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
  currency: Currency,
  missingBecause: Schema.Literal("noRates").annotate({
    description: "There is no exchange rate to convert any of the money with.",
  }),
});

export const EstimatedTotal = Schema.Union([Estimate, NoEstimate]);

export const EstimatedTotals = Schema.Array(EstimatedTotal).annotate({
  description:
    "One for each home currency, in the user's order, and none until they set one. Each is all of the user's money again, so never add them up. It is an estimate, not a real amount: every currency's total converted to the home currency at the latest exchange rates, and added up. Always say that it is an estimate and give the date of its rates. When there is none in a home currency, it says why.",
});

interface RealTotal extends Unit {
  readonly balance: number;
  readonly unallocated: number;
}

/** Whether any of the totals needs an exchange rate to count towards one of the estimates. */
export const needsRates = (
  totals: ReadonlyArray<RealTotal>,
  homeCurrencies: ReadonlyArray<Unit>,
): boolean => homeCurrencies.some((home) => needsRate(totals, home));

const estimatedTotal = (
  totals: ReadonlyArray<RealTotal>,
  homeCurrency: Unit,
  rates: ExchangeRates,
): typeof EstimatedTotal.Type => {
  const { converted, ratesFrom, leftOut } = conversion(totals, homeCurrency, rates);
  if (converted.length === 0 && totals.length > 0)
    return { currency: homeCurrency.currency, missingBecause: "noRates" };
  return {
    currency: homeCurrency.currency,
    decimals: homeCurrency.decimals,
    balance: Math.round(sumOf(converted.map(({ balance, factor }) => balance * factor))),
    unallocated: Math.round(
      sumOf(converted.map(({ unallocated, factor }) => unallocated * factor)),
    ),
    ...(ratesFrom === undefined ? {} : { ratesFrom }),
    leftOut,
  };
};

export const estimatedTotals = (
  totals: ReadonlyArray<RealTotal>,
  homeCurrencies: ReadonlyArray<Unit>,
  rates: ExchangeRates,
): typeof EstimatedTotals.Type =>
  homeCurrencies.map((homeCurrency) => estimatedTotal(totals, homeCurrency, rates));
