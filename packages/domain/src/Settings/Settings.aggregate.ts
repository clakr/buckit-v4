import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { type Currency, decimalsOf, isCurrency } from "../Currency.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { unitFields } from "../perCurrency.ts";
import { isTimeZone } from "../TimeZone.ts";
import { UnknownCurrency } from "../UnknownCurrency.rejection.ts";
import { UserId } from "../User.id.ts";
import { HomeCurrencySet } from "./HomeCurrencySet.event.ts";
import { HomeCurrenciesSet, SetHomeCurrencies } from "./SetHomeCurrencies.command.ts";
import { SetTimeZone, TimeZoneSet, UnknownTimeZone } from "./SetTimeZone.command.ts";

const Units = Schema.Array(Schema.Struct(unitFields));

export const SettingsState = Schema.Struct({
  /** The only home currency of a user who last set it when they could have just one. */
  homeCurrency: Schema.NullOr(Schema.Struct(unitFields)),
  /** Missing until the user sets a list, also in settings stored before there were lists. */
  homeCurrencies: Schema.optionalKey(Units),
  timeZone: Schema.NullOr(Schema.String),
});

export const homeCurrenciesOf = ({
  homeCurrency,
  homeCurrencies,
}: typeof SettingsState.Type): typeof Units.Type =>
  homeCurrencies ?? (homeCurrency === null ? [] : [homeCurrency]);

/** The currencies with their decimals, each once. */
const unitsOf = (currencies: ReadonlyArray<Currency>): typeof Units.Type =>
  [...new Set(currencies)].map((currency) => ({ currency, decimals: decimalsOf(currency) }));

const sameCurrencies = (one: typeof Units.Type, other: typeof Units.Type): boolean =>
  one.length === other.length &&
  one.every(({ currency }, place) => currency === other[place]?.currency);

export class Settings extends Domain.Aggregate("Settings", {
  id: UserId,
  state: SettingsState,
  initial: { homeCurrency: null, timeZone: null },
  commands: [SetHomeCurrencies, SetTimeZone],
  events: [HomeCurrencySet],
  keyOf: (cmd) => cmd.ownerId,
  decide: {
    SetHomeCurrencies: Effect.fn(function* (settings, { ownerId, homeCurrencies: asked }) {
      const userId = yield* CurrentUser;
      const agentId = yield* CurrentAgent;
      if (ownerId !== userId) return yield* new NotOwner();
      const unknown = asked.find((code) => !isCurrency(code));
      if (unknown !== undefined) return yield* new UnknownCurrency({ currency: unknown });
      const homeCurrencies = unitsOf(asked.filter(isCurrency));
      if (sameCurrencies(homeCurrencies, homeCurrenciesOf(settings))) return [];
      return [new HomeCurrenciesSet({ homeCurrencies, userId, agentId })];
    }),
    SetTimeZone: Effect.fn(function* (settings, { ownerId, timeZone }) {
      const userId = yield* CurrentUser;
      const agentId = yield* CurrentAgent;
      if (ownerId !== userId) return yield* new NotOwner();
      if (!isTimeZone(timeZone)) return yield* new UnknownTimeZone({ timeZone });
      if (settings.timeZone === timeZone) return [];
      return [new TimeZoneSet({ timeZone, userId, agentId })];
    }),
  },
  evolve: {
    HomeCurrencySet: (settings, { currency, decimals }) => ({
      ...settings,
      homeCurrency: { currency, decimals },
    }),
    HomeCurrenciesSet: (settings, { homeCurrencies }) => ({
      ...settings,
      homeCurrency: null,
      homeCurrencies,
    }),
    TimeZoneSet: (settings, { timeZone }) => ({ ...settings, timeZone }),
  },
  transitions: {
    HomeCurrenciesAreSetAsAskedAndAlone: ({ before, after, command }) =>
      command._tag !== "SetHomeCurrencies" ||
      (sameCurrencies(
        homeCurrenciesOf(after),
        unitsOf(command.homeCurrencies.filter(isCurrency)),
      ) &&
        after.timeZone === before.timeZone),
    ATimeZoneIsSetAsAskedAndAlone: ({ before, after, command }) =>
      command._tag !== "SetTimeZone" ||
      (after.timeZone === command.timeZone &&
        after.homeCurrency === before.homeCurrency &&
        after.homeCurrencies === before.homeCurrencies),
    SettingsChangeOnlyForTheirOwner: Effect.fn(function* ({ command }) {
      return command.ownerId === (yield* CurrentUser);
    }),
  },
}) {}
