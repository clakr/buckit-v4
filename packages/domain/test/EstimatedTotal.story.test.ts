import { Story } from "@alchemy.run/domain/Story";
import { it } from "@effect/vitest";
import { Account } from "../src/Account/Account.aggregate.ts";
import { AccountId } from "../src/Account/Account.id.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { AccountReconciled } from "../src/Account/ReconcileAccount.command.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { Currency } from "../src/Currency.ts";
import type { ExchangeRates } from "../src/ExchangeRate/ExchangeRates.ts";
import {
  ExchangeRateSource,
  RatesUnavailable,
} from "../src/ExchangeRate/ExchangeRateSource.external.ts";
import type { EstimatedTotal } from "../src/Overview/estimatedTotal.ts";
import { Overview } from "../src/Overview/Overview.query.ts";
import { HomeCurrenciesSet } from "../src/Settings/SetHomeCurrencies.command.ts";
import { TimeZoneSet } from "../src/Settings/SetTimeZone.command.ts";
import { Settings } from "../src/Settings/Settings.aggregate.ts";
import { FakeRateSource } from "./FakeRateSource.ts";
import {
  agent,
  ana,
  as,
  at,
  cash,
  given,
  givenTithesInSavings,
  handlersWith,
  listed,
  opened,
  openedDollars,
  savings,
} from "./fixtures.ts";

const by = { userId: ana, agentId: agent };
const PHP = Currency.make("PHP");
const USD = Currency.make("USD");
const JPY = Currency.make("JPY");
const yen = Account.ref(AccountId.make("0b0e7a52-5d0c-4c53-9a53-0d6f6f0f7a03"));

/** One dollar is 50 pesos, and one yen is 0.40 pesos. */
const rates = {
  EUR: { perEuro: 1, date: "2026-01-20" },
  PHP: { perEuro: 60, date: "2026-01-20" },
  USD: { perEuro: 1.2, date: "2026-01-19" },
  JPY: { perEuro: 150, date: "2026-01-17" },
} satisfies ExchangeRates;
const withoutYen = { EUR: rates.EUR, PHP: rates.PHP, USD: rates.USD };
const withoutPesos = { EUR: rates.EUR, USD: rates.USD };

/** A day later, one dollar is 60 pesos. */
const nextRates = {
  ...rates,
  PHP: { perEuro: 72, date: "2026-01-21" },
  USD: { perEuro: 1.2, date: "2026-01-21" },
} satisfies ExchangeRates;

/** A story in which the rate source gives these answers, one for each time it is asked. */
const storyWith = (...answers: Parameters<typeof FakeRateSource>) =>
  Story.make(Buckit, { layer: handlersWith(FakeRateSource(...answers)) });

const givenHomeCurrencies = (
  ...homeCurrencies: (typeof HomeCurrenciesSet.Type)["homeCurrencies"]
) => Story.given(Settings.ref(ana), new HomeCurrenciesSet({ homeCurrencies, ...by }));
const givenHomeCurrency = (currency: Currency, decimals = 2) =>
  givenHomeCurrencies({ currency, decimals });

const openedYen = {
  ...opened,
  name: "Yen",
  currency: JPY,
  decimals: 0,
  openingBalance: 1_000,
};

const estimate = (...estimatedTotals: ReadonlyArray<typeof EstimatedTotal.Type>) =>
  Story.query(Overview, {}, { estimatedTotals });

const asked = Story.call(ExchangeRateSource.latest, undefined);
const fetched = (latest: ExchangeRates) =>
  [asked, Story.returned(ExchangeRateSource.latest, latest)] as const;
const notFetched = [
  asked,
  Story.failed(ExchangeRateSource.latest, new RatesUnavailable()),
] as const;

it.effect("without a home currency the overview shows no estimate", () =>
  storyWith()(
    ...given(savings, new AccountOpened(opened)),
    as(ana),
    Story.query(
      Overview,
      {},
      {
        settings: { homeCurrencies: [], timeZone: null, today: null },
        estimatedTotals: [],
      },
    ),
  ),
);

it.effect("the overview shows the user's settings and today's date in their time zone", () =>
  storyWith()(
    givenHomeCurrency(PHP),
    Story.given(Settings.ref(ana), new TimeZoneSet({ timeZone: "Asia/Manila", ...by })),
    ...at("2026-01-20T18:00:00Z"),
    as(ana),
    Story.query(
      Overview,
      {},
      { settings: { homeCurrencies: [PHP], timeZone: "Asia/Manila", today: "2026-01-21" } },
    ),
  ),
);

it.effect(
  "the estimate adds up every currency beside the real totals, which stay as they are",
  () =>
    storyWith(rates)(
      ...given(savings, new AccountOpened(opened)),
      ...given(cash, new AccountOpened(openedDollars)),
      ...given(yen, new AccountOpened(openedYen)),
      ...givenTithesInSavings,
      givenHomeCurrency(PHP),
      ...at("2026-01-20T18:00:00Z"),
      as(ana),
      Story.query(
        Overview,
        {},
        {
          // PHP 1,500.50 + USD 100.00 at 50 + JPY 1,000 at 0.40, of which PHP 1,400.00 is for tithes.
          estimatedTotals: [
            {
              currency: PHP,
              decimals: 2,
              balance: 690_050,
              unallocated: 550_050,
              ratesFrom: "2026-01-17",
              leftOut: [],
            },
          ],
          totals: [
            { currency: JPY, decimals: 0, balance: 1_000, unallocated: 1_000 },
            { currency: PHP, decimals: 2, balance: 150_050, unallocated: 10_050 },
            { currency: USD, decimals: 2, balance: 10_000, unallocated: 10_000 },
          ],
        },
      ),
      ...fetched(rates),
    ),
);

// At 2.5 yen for a peso: JPY 3,751.25, 3,751.75 and -3,751.75.
for (const [pesos, yenTotal] of [
  [150_050, 3_751],
  [150_070, 3_752],
  [-150_070, -3_752],
] as const) {
  it.effect(`an estimate of ${pesos} centavos is rounded to ${yenTotal} whole yen`, () =>
    storyWith(rates)(
      ...given(savings, new AccountOpened(opened)),
      Story.given(
        savings,
        new AccountReconciled({
          difference: pesos - opened.openingBalance,
          balanceAfter: pesos,
          date: "2026-01-15",
          ...by,
        }),
      ),
      givenHomeCurrency(JPY, 0),
      ...at("2026-01-20T18:00:00Z"),
      as(ana),
      estimate({
        currency: JPY,
        decimals: 0,
        balance: yenTotal,
        unallocated: yenTotal,
        ratesFrom: "2026-01-17",
        leftOut: [],
      }),
      ...fetched(rates),
    ),
  );
}

it.effect("a converted amount counts with the decimals its currency had", () =>
  storyWith(rates)(
    ...given(savings, new AccountOpened({ ...openedDollars, decimals: 0, openingBalance: 9 })),
    ...given(cash, new AccountOpened({ ...openedDollars, name: "New dollars" })),
    givenHomeCurrency(PHP),
    ...at("2026-01-20T18:00:00Z"),
    as(ana),
    // USD 9 and USD 100.00, at 50.
    estimate({
      currency: PHP,
      decimals: 2,
      balance: 545_000,
      unallocated: 545_000,
      ratesFrom: "2026-01-19",
      leftOut: [],
    }),
    ...fetched(rates),
  ),
);

it.effect("amounts whose currency had other decimals each count for what they are worth", () =>
  storyWith()(
    ...given(savings, new AccountOpened(opened)),
    ...given(cash, new AccountOpened({ ...opened, name: "Old", decimals: 0, openingBalance: 9 })),
    givenHomeCurrency(PHP),
    as(ana),
    estimate({ currency: PHP, decimals: 2, balance: 150_950, unallocated: 150_950, leftOut: [] }),
  ),
);

it.effect("money in the home currency alone needs no rates", () =>
  storyWith()(
    ...given(savings, new AccountOpened(opened)),
    givenHomeCurrency(PHP),
    as(ana),
    estimate({ currency: PHP, decimals: 2, balance: 150_050, unallocated: 150_050, leftOut: [] }),
  ),
);

it.effect("a currency without a rate is left out of the estimate and named", () =>
  storyWith(withoutYen)(
    ...given(savings, new AccountOpened(opened)),
    ...given(cash, new AccountOpened(openedDollars)),
    ...given(yen, new AccountOpened(openedYen)),
    givenHomeCurrency(PHP),
    ...at("2026-01-20T18:00:00Z"),
    as(ana),
    estimate({
      currency: PHP,
      decimals: 2,
      balance: 650_050,
      unallocated: 650_050,
      ratesFrom: "2026-01-19",
      leftOut: [JPY],
    }),
    ...fetched(withoutYen),
  ),
);

it.effect("when the home currency has no rate, only money in it is counted", () =>
  storyWith(withoutPesos)(
    ...given(savings, new AccountOpened(opened)),
    ...given(cash, new AccountOpened(openedDollars)),
    givenHomeCurrency(PHP),
    ...at("2026-01-20T18:00:00Z"),
    as(ana),
    estimate({
      currency: PHP,
      decimals: 2,
      balance: 150_050,
      unallocated: 150_050,
      leftOut: [USD],
    }),
    ...fetched(withoutPesos),
  ),
);

it.effect("when no total can be converted, the overview shows no estimate and says why", () =>
  storyWith("fails")(
    ...given(cash, new AccountOpened(openedDollars)),
    givenHomeCurrency(PHP),
    ...at("2026-01-20T18:00:00Z"),
    as(ana),
    estimate({ currency: PHP, missingBecause: "noRates" }),
    ...notFetched,
  ),
);

it.effect("each home currency gets its own estimate of all the money, from one fetch", () =>
  storyWith(rates)(
    ...given(savings, new AccountOpened(opened)),
    ...given(cash, new AccountOpened(openedDollars)),
    givenHomeCurrencies({ currency: USD, decimals: 2 }, { currency: PHP, decimals: 2 }),
    ...at("2026-01-20T18:00:00Z"),
    as(ana),
    // PHP 1,500.50 and USD 100.00, at 50.
    estimate(
      {
        currency: USD,
        decimals: 2,
        balance: 13_001,
        unallocated: 13_001,
        ratesFrom: "2026-01-19",
        leftOut: [],
      },
      {
        currency: PHP,
        decimals: 2,
        balance: 650_050,
        unallocated: 650_050,
        ratesFrom: "2026-01-19",
        leftOut: [],
      },
    ),
    ...fetched(rates),
  ),
);

it.effect("one home currency can have an estimate while another has none", () =>
  storyWith("fails")(
    ...given(savings, new AccountOpened(opened)),
    givenHomeCurrencies({ currency: USD, decimals: 2 }, { currency: PHP, decimals: 2 }),
    ...at("2026-01-20T18:00:00Z"),
    as(ana),
    estimate(
      { currency: USD, missingBecause: "noRates" },
      { currency: PHP, decimals: 2, balance: 150_050, unallocated: 150_050, leftOut: [] },
    ),
    ...notFetched,
  ),
);

const inPesos = (balance: number, ratesFrom: string) =>
  estimate({ currency: PHP, decimals: 2, balance, unallocated: balance, ratesFrom, leftOut: [] });

const givenDollars = [
  ...given(cash, new AccountOpened(openedDollars)),
  givenHomeCurrency(PHP),
] as const;

it.effect("when the very first fetch fails, the next try is an hour later too", () =>
  storyWith("fails", rates)(
    ...givenDollars,
    as(ana),
    ...at("2026-01-20T08:00:00Z"),
    estimate({ currency: PHP, missingBecause: "noRates" }),
    ...notFetched,
    ...at("2026-01-20T08:59:59Z"),
    estimate({ currency: PHP, missingBecause: "noRates" }),
    ...at("2026-01-20T09:00:00Z"),
    inPesos(500_000, "2026-01-19"),
    ...fetched(rates),
  ),
);

it.effect("rates are fetched again only after a day", () =>
  storyWith(rates, nextRates)(
    ...givenDollars,
    as(ana),
    ...at("2026-01-20T08:00:00Z"),
    inPesos(500_000, "2026-01-19"),
    ...fetched(rates),
    ...at("2026-01-21T07:59:59Z"),
    inPesos(500_000, "2026-01-19"),
    ...at("2026-01-21T08:00:00Z"),
    inPesos(600_000, "2026-01-21"),
    ...fetched(nextRates),
    // The account still holds what was recorded.
    Story.query(
      Overview,
      {},
      {
        accounts: [
          {
            ...listed,
            accountId: cash.id,
            name: "Dollars",
            currency: USD,
            balance: 10_000,
            unallocated: 10_000,
          },
        ],
      },
    ),
  ),
);

const failures = [
  ["fails", notFetched],
  ["never answers", [asked, Story.died(ExchangeRateSource.latest)]],
] as const;

for (const [failure, ended] of failures) {
  it.effect(`when the rate source ${failure}, the last known rates are used for an hour`, () =>
    storyWith(rates, failure, nextRates)(
      ...givenDollars,
      as(ana),
      ...at("2026-01-20T08:00:00Z"),
      inPesos(500_000, "2026-01-19"),
      ...fetched(rates),
      ...at("2026-01-21T08:00:00Z"),
      inPesos(500_000, "2026-01-19"),
      ...ended,
      ...at("2026-01-21T08:59:59Z"),
      inPesos(500_000, "2026-01-19"),
      ...at("2026-01-21T09:00:00Z"),
      inPesos(600_000, "2026-01-21"),
      ...fetched(nextRates),
    ),
  );
}
