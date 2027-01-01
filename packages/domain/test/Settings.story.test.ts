import { Story } from "@alchemy.run/domain/Story";
import { it } from "@effect/vitest";
import { Buckit } from "../src/Buckit.model.ts";
import { Currency } from "../src/Currency.ts";
import { NotOwner } from "../src/NotOwner.rejection.ts";
import { HomeCurrencySet, SetHomeCurrency } from "../src/Settings/SetHomeCurrency.command.ts";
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

it.effect("a user has no home currency and no time zone until they set them", () =>
  story(
    as(ana),
    Story.query(SettingsDetails, {}, { homeCurrency: null, timeZone: null, today: null }),
  ),
);

it.effect("a user sets their home currency and changes it later", () =>
  story(
    as(ana),
    throughAgent,
    Story.when(new SetHomeCurrency({ ownerId: ana, homeCurrency: "PHP" })),
    Story.then(anas, new HomeCurrencySet({ currency: PHP, decimals: 2, ...by })),
    Story.query(SettingsDetails, {}, { homeCurrency: PHP, timeZone: null, today: null }),
    Story.when(new SetHomeCurrency({ ownerId: ana, homeCurrency: "USD" })),
    Story.then(anas, new HomeCurrencySet({ currency: USD, decimals: 2, ...by })),
    Story.query(SettingsDetails, {}, { homeCurrency: USD, timeZone: null, today: null }),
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
      { homeCurrency: null, timeZone: "Asia/Manila", today: "2026-01-21" },
    ),
    Story.when(new SetTimeZone({ ownerId: ana, timeZone: "America/New_York" })),
    Story.then(anas, new TimeZoneSet({ timeZone: "America/New_York", ...by })),
    Story.query(
      SettingsDetails,
      {},
      { homeCurrency: null, timeZone: "America/New_York", today: "2026-01-20" },
    ),
  ),
);

it.effect("setting what is already set records nothing", () =>
  story(
    Story.given(anas, new HomeCurrencySet({ currency: PHP, decimals: 2, ...by })),
    Story.given(anas, new TimeZoneSet({ timeZone: "Asia/Manila", ...by })),
    as(ana),
    throughAgent,
    Story.when(new SetHomeCurrency({ ownerId: ana, homeCurrency: "PHP" })),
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
      Story.when(new SetHomeCurrency({ ownerId: ana, homeCurrency })),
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
    Story.given(anas, new HomeCurrencySet({ currency: PHP, decimals: 2, ...by })),
    as(ben),
    throughAgent,
    Story.when(new SetHomeCurrency({ ownerId: ana, homeCurrency: "USD" })),
    Story.rejected(new NotOwner()),
    Story.when(new SetTimeZone({ ownerId: ana, timeZone: "Asia/Manila" })),
    Story.rejected(new NotOwner()),
    Story.query(SettingsDetails, {}, { homeCurrency: null, timeZone: null, today: null }),
  ),
);

it.effect("a request ID that set something can't set something else", () =>
  story(
    as(ana),
    throughAgent,
    Story.when(new SetHomeCurrency({ ownerId: ana, homeCurrency: "PHP" }), { commandId: "one" }),
    Story.then(anas, new HomeCurrencySet({ currency: PHP, decimals: 2, ...by })),
    Story.when(new SetHomeCurrency({ ownerId: ana, homeCurrency: "PHP" }), { commandId: "one" }),
    Story.then(anas),
    Story.when(new SetHomeCurrency({ ownerId: ana, homeCurrency: "USD" }), { commandId: "one" }),
    refusedAsReused("one"),
  ),
);
