import { Story } from "@alchemy.run/domain/Story";
import { it } from "@effect/vitest";
import { Buckit } from "../src/Buckit.model.ts";
import { Currency } from "../src/Currency.ts";
import { NotOwner } from "../src/NotOwner.rejection.ts";
import { HomeCurrencySet } from "../src/Settings/HomeCurrencySet.event.ts";
import { HomeCurrenciesSet, SetHomeCurrencies } from "../src/Settings/SetHomeCurrencies.command.ts";
import { SetTimeZone, TimeZoneSet, UnknownTimeZone } from "../src/Settings/SetTimeZone.command.ts";
import { Settings } from "../src/Settings/Settings.aggregate.ts";
import { SettingsDetails } from "../src/Settings/SettingsDetails.query.ts";
import { UnknownCurrency } from "../src/UnknownCurrency.rejection.ts";
import { agent, ana, as, at, ben, handlers, refusedAsReused, throughAgent } from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const anas = Settings.ref(ana);
const by = { userId: ana, agentId: agent };
const PHP = Currency.make("PHP");
const USD = Currency.make("USD");
const pesos = { currency: PHP, decimals: 2 };
const dollars = { currency: USD, decimals: 2 };

it.effect("a user has no home currency and no time zone until they set them", () =>
  story(
    as(ana),
    Story.query(SettingsDetails, {}, { homeCurrencies: [], timeZone: null, today: null }),
  ),
);

it.effect("a user sets their home currencies and changes them later", () =>
  story(
    as(ana),
    throughAgent,
    Story.when(new SetHomeCurrencies({ ownerId: ana, homeCurrencies: ["PHP"] })),
    Story.then(anas, new HomeCurrenciesSet({ homeCurrencies: [pesos], ...by })),
    Story.query(SettingsDetails, {}, { homeCurrencies: [PHP], timeZone: null, today: null }),
    Story.when(new SetHomeCurrencies({ ownerId: ana, homeCurrencies: ["USD"] })),
    Story.then(anas, new HomeCurrenciesSet({ homeCurrencies: [dollars], ...by })),
    Story.query(SettingsDetails, {}, { homeCurrencies: [USD], timeZone: null, today: null }),
  ),
);

it.effect("a user has several home currencies, in their own order and each once", () =>
  story(
    as(ana),
    throughAgent,
    Story.when(new SetHomeCurrencies({ ownerId: ana, homeCurrencies: ["USD", "PHP", "USD"] })),
    Story.then(anas, new HomeCurrenciesSet({ homeCurrencies: [dollars, pesos], ...by })),
    Story.query(SettingsDetails, {}, { homeCurrencies: [USD, PHP], timeZone: null, today: null }),
    Story.when(new SetHomeCurrencies({ ownerId: ana, homeCurrencies: ["PHP", "USD"] })),
    Story.then(anas, new HomeCurrenciesSet({ homeCurrencies: [pesos, dollars], ...by })),
    Story.when(new SetHomeCurrencies({ ownerId: ana, homeCurrencies: [] })),
    Story.then(anas, new HomeCurrenciesSet({ homeCurrencies: [], ...by })),
    Story.query(SettingsDetails, {}, { homeCurrencies: [], timeZone: null, today: null }),
  ),
);

it.effect("a home currency set while there could be only one still counts", () =>
  story(
    Story.given(anas, new HomeCurrencySet({ ...pesos, ...by })),
    as(ana),
    throughAgent,
    Story.query(SettingsDetails, {}, { homeCurrencies: [PHP], timeZone: null, today: null }),
    Story.when(new SetHomeCurrencies({ ownerId: ana, homeCurrencies: ["PHP"] })),
    Story.then(anas),
    Story.when(new SetHomeCurrencies({ ownerId: ana, homeCurrencies: ["PHP", "USD"] })),
    Story.then(anas, new HomeCurrenciesSet({ homeCurrencies: [pesos, dollars], ...by })),
    Story.query(SettingsDetails, {}, { homeCurrencies: [PHP, USD], timeZone: null, today: null }),
  ),
);

it.effect("a user sets their time zone and changes it later, and today follows it", () =>
  story(
    ...at("2026-01-20T18:00:00Z"),
    as(ana),
    throughAgent,
    Story.when(new SetTimeZone({ ownerId: ana, timeZone: "Asia/Manila" })),
    Story.then(anas, new TimeZoneSet({ timeZone: "Asia/Manila", ...by })),
    Story.query(
      SettingsDetails,
      {},
      { homeCurrencies: [], timeZone: "Asia/Manila", today: "2026-01-21" },
    ),
    Story.when(new SetTimeZone({ ownerId: ana, timeZone: "America/New_York" })),
    Story.then(anas, new TimeZoneSet({ timeZone: "America/New_York", ...by })),
    Story.query(
      SettingsDetails,
      {},
      { homeCurrencies: [], timeZone: "America/New_York", today: "2026-01-20" },
    ),
  ),
);

it.effect("setting what is already set records nothing", () =>
  story(
    Story.given(anas, new HomeCurrenciesSet({ homeCurrencies: [pesos], ...by })),
    Story.given(anas, new TimeZoneSet({ timeZone: "Asia/Manila", ...by })),
    as(ana),
    throughAgent,
    Story.when(new SetHomeCurrencies({ ownerId: ana, homeCurrencies: ["PHP"] })),
    Story.then(anas),
    Story.when(new SetTimeZone({ ownerId: ana, timeZone: "Asia/Manila" })),
    Story.then(anas),
  ),
);

for (const homeCurrency of ["php", "XXX", ""]) {
  it.effect(`"${homeCurrency}" can't be a home currency`, () =>
    story(
      as(ana),
      throughAgent,
      Story.when(new SetHomeCurrencies({ ownerId: ana, homeCurrencies: ["PHP", homeCurrency] })),
      Story.rejected(new UnknownCurrency({ currency: homeCurrency })),
    ),
  );
}

for (const timeZone of ["Manila", "Asia/Nowhere", "+08:00", ""]) {
  it.effect(`"${timeZone}" can't be a time zone`, () =>
    story(
      as(ana),
      throughAgent,
      Story.when(new SetTimeZone({ ownerId: ana, timeZone })),
      Story.rejected(new UnknownTimeZone({ timeZone })),
    ),
  );
}

it.effect("nobody sets or sees anyone else's settings", () =>
  story(
    Story.given(anas, new HomeCurrenciesSet({ homeCurrencies: [pesos], ...by })),
    as(ben),
    throughAgent,
    Story.when(new SetHomeCurrencies({ ownerId: ana, homeCurrencies: ["USD"] })),
    Story.rejected(new NotOwner()),
    Story.when(new SetTimeZone({ ownerId: ana, timeZone: "Asia/Manila" })),
    Story.rejected(new NotOwner()),
    Story.query(SettingsDetails, {}, { homeCurrencies: [], timeZone: null, today: null }),
  ),
);

it.effect("a request ID that set something can't set something else", () =>
  story(
    as(ana),
    throughAgent,
    Story.when(new SetHomeCurrencies({ ownerId: ana, homeCurrencies: ["PHP"] }), {
      commandId: "one",
    }),
    Story.then(anas, new HomeCurrenciesSet({ homeCurrencies: [pesos], ...by })),
    Story.when(new SetHomeCurrencies({ ownerId: ana, homeCurrencies: ["PHP"] }), {
      commandId: "one",
    }),
    Story.then(anas),
    Story.when(new SetHomeCurrencies({ ownerId: ana, homeCurrencies: ["USD"] }), {
      commandId: "one",
    }),
    refusedAsReused("one"),
  ),
);
