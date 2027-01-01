import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { decimalsOf, isCurrency } from "../Currency.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { unitFields } from "../perCurrency.ts";
import { isTimeZone } from "../TimeZone.ts";
import { UnknownCurrency } from "../UnknownCurrency.rejection.ts";
import { UserId } from "../User.id.ts";
import { HomeCurrencySet, SetHomeCurrency } from "./SetHomeCurrency.command.ts";
import { SetTimeZone, TimeZoneSet, UnknownTimeZone } from "./SetTimeZone.command.ts";

export const SettingsState = Schema.Struct({
  homeCurrency: Schema.NullOr(Schema.Struct(unitFields)),
  timeZone: Schema.NullOr(Schema.String),
});

export class Settings extends Domain.Aggregate("Settings", {
  id: UserId,
  state: SettingsState,
  initial: { homeCurrency: null, timeZone: null },
  commands: [SetHomeCurrency, SetTimeZone],
  keyOf: (cmd) => cmd.ownerId,
  decide: {
    SetHomeCurrency: Effect.fn(function* (settings, { ownerId, homeCurrency }) {
      const userId = yield* CurrentUser;
      const agentId = yield* CurrentAgent;
      if (ownerId !== userId) return yield* new NotOwner();
      if (!isCurrency(homeCurrency)) return yield* new UnknownCurrency({ currency: homeCurrency });
      if (settings.homeCurrency !== null && settings.homeCurrency.currency === homeCurrency)
        return [];
      return [
        new HomeCurrencySet({
          currency: homeCurrency,
          decimals: decimalsOf(homeCurrency),
          userId,
          agentId,
        }),
      ];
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
    TimeZoneSet: (settings, { timeZone }) => ({ ...settings, timeZone }),
  },
  transitions: {
    AHomeCurrencyIsSetAsAskedAndAlone: ({ before, after, command }) =>
      command._tag !== "SetHomeCurrency" ||
      (after.homeCurrency !== null &&
        after.homeCurrency.currency === command.homeCurrency &&
        after.timeZone === before.timeZone),
    ATimeZoneIsSetAsAskedAndAlone: ({ before, after, command }) =>
      command._tag !== "SetTimeZone" ||
      (after.timeZone === command.timeZone && after.homeCurrency === before.homeCurrency),
    SettingsChangeOnlyForTheirOwner: Effect.fn(function* ({ command }) {
      return command.ownerId === (yield* CurrentUser);
    }),
  },
}) {}
