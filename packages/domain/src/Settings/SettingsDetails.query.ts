import * as Domain from "@alchemy.run/domain";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import { CurrentUser } from "../CurrentUser.context.ts";
import { Session } from "../Session.middleware.ts";
import { Settings } from "./Settings.aggregate.ts";
import { ShownSettings, shownSettings } from "./shownSettings.ts";

export class SettingsDetails extends Domain.Query(
  "SettingsDetails",
  { middleware: [Session], input: {}, success: ShownSettings },
  { description: "The user's home currency and time zone, and today's date there." },
) {}

export const SettingsDetailsLive = SettingsDetails.toLayer(
  Effect.gen(function* () {
    const settings = yield* Settings;
    return Effect.fn(function* () {
      return shownSettings(yield* settings.get(yield* CurrentUser), yield* DateTime.now);
    });
  }),
);
