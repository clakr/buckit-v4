import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { amountRefusal } from "../amountRefusal.ts";
import { isAfter, isCalendarDate, type Today } from "../CalendarDate.ts";
import { type Currency, decimalsOf } from "../Currency.ts";
import { InvalidDate } from "../InvalidDate.rejection.ts";
import { unitFields } from "../perCurrency.ts";
import { DeadlinePassed } from "./DeadlinePassed.rejection.ts";

/** The amount a goal aims for, with the decimals its currency had when it was set. */
export const Target = Schema.Struct({ amount: Amount, ...unitFields });

export const isSameTarget = (one: typeof Target.Type, other: typeof Target.Type): boolean =>
  one.amount === other.amount && one.currency === other.currency && one.decimals === other.decimals;

export const targetInput = Schema.Struct({
  amount: Schema.Finite.annotate({
    description:
      "A whole number of the currency's smallest unit, above zero: 150050 is PHP 1,500.50.",
  }),
  currency: Schema.String.annotate({ description: "An ISO 4217 code, such as PHP." }),
}).annotate({
  description:
    "The amount the goal aims for, in one currency. Money in any currency can be set aside for it.",
});

export const deadlineInput = Schema.String.annotate({
  description: "The last day to reach the target, as YYYY-MM-DD: today or later.",
});

/** A target in a known currency, or why its amount can't be one. */
export const targetOf = (amount: number, currency: Currency) =>
  amountRefusal(amount) ?? {
    _tag: "Target" as const,
    target: { amount, currency, decimals: decimalsOf(currency) },
  };

export const deadlineRefusal = (deadline: string, { earliest }: Today) => {
  if (!isCalendarDate(deadline)) return new InvalidDate({ date: deadline });
  return isAfter(earliest, deadline) ? new DeadlinePassed({ deadline, earliest }) : undefined;
};
