import type { Unit } from "@buckit/domain/perCurrency";

/** An amount in its currency's smallest unit, as people read it. */
export const money = (
  amount: number,
  { currency, decimals }: Unit,
  signDisplay: "auto" | "exceptZero" = "auto",
) =>
  new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    currencyDisplay: "code",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    signDisplay,
  }).format(amount / 10 ** decimals);

/** A date on the calendar, which is the same day in every time zone. */
export const shownDate = (date: string) =>
  new Date(date).toLocaleDateString(undefined, { dateStyle: "medium", timeZone: "UTC" });
