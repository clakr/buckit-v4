import type { ActivityLogEntry } from "@buckit/domain/Activity/ActivityLogEntry";
import type { Unit } from "@buckit/domain/perCurrency";
import type { ShownSettings } from "@buckit/domain/Settings/shownSettings";
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";

type Entry = typeof ActivityLogEntry.Type;
type SettingsFields = typeof ShownSettings.Type;
/** Named, so that a page's type can refer to it without the domain's own types. */
export interface Settings extends SettingsFields {}

const read = async (address: string) => {
  const response = await fetch(address);
  // The session ended while the page was open.
  if (response.status === 401) window.location.assign("/sign-in");
  if (!response.ok) throw new Error(`${address} answered with ${response.status}`);
  return response.json();
};

export const settingsQuery = queryOptions({
  queryKey: ["settings"],
  queryFn: (): Promise<Settings> => read("/api/settings"),
});

export interface ActivityPage {
  readonly entries: ReadonlyArray<Entry>;
  readonly cursor: string | null;
  /** By the agent's ID. An agent that never published a name isn't in it. */
  readonly agentNames: Readonly<Record<string, string>>;
}

export const activityQuery = infiniteQueryOptions({
  queryKey: ["activity"],
  queryFn: ({ pageParam: after }): Promise<ActivityPage> =>
    read(after === "" ? "/api/activity" : `/api/activity?${new URLSearchParams({ after })}`),
  initialPageParam: "",
  getNextPageParam: ({ cursor }) => cursor,
});

export const kindNames: Readonly<Record<Entry["kind"], string>> = {
  openingBalance: "Opening balance",
  moneyIn: "Money in",
  moneyOut: "Money out",
  transferOut: "Transfer out",
  transferIn: "Transfer in",
  reversal: "Reversal",
  reconciliation: "Reconciliation",
  earmark: "Earmark",
  release: "Release",
  earmarkMove: "Earmark move",
  accountRenamed: "Account renamed",
  accountClosed: "Account closed",
  bucketCreated: "Bucket created",
  bucketRenamed: "Bucket renamed",
  bucketClosed: "Bucket closed",
  goalCreated: "Goal created",
  goalRenamed: "Goal renamed",
  goalChanged: "Goal changed",
  goalAchieved: "Goal achieved",
  goalAbandoned: "Goal abandoned",
  contactCreated: "Contact created",
  contactRenamed: "Contact renamed",
  debtStarted: "Debt started",
  debtPaid: "Debt paid",
  debtWrittenOff: "Debt written off",
  debtEntryReversed: "Debt entry reversed",
  distribution: "Distribution",
  distributionPlanCreated: "Distribution plan created",
  distributionPlanRenamed: "Distribution plan renamed",
  distributionPlanChanged: "Distribution plan changed",
  distributionPlanClosed: "Distribution plan closed",
  homeCurrenciesSet: "Home currencies set",
  timeZoneSet: "Time zone set",
};

const money = (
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

const change = (before: string | undefined, after: string) =>
  before === undefined ? after : `${before} → ${after}`;

const listed = (currencies: ReadonlyArray<string>) =>
  currencies.length === 0 ? "none" : currencies.join(", ");

const purposeChange = (purpose: NonNullable<Entry["earmark"]>, unit: Unit) =>
  `${purpose.goalId === undefined ? "Bucket" : "Goal"} ${purpose.name}: ${money(purpose.change, unit, "exceptZero")}`;

type Lines = NonNullable<Entry["lines"]>["after"];

/** What a plan gives each bucket, goal and debt. */
const planLines = ({ earmarks, debts }: Lines, unit: Unit) => {
  const share = ({ amount, percent }: { readonly amount?: number; readonly percent?: number }) =>
    amount === undefined ? `${percent}%` : money(amount, unit);
  return [
    ...earmarks.map((line) => `${line.name} ${share(line)}`),
    ...debts.map((line) => `debt with ${line.contact?.name ?? line.debtId} ${share(line)}`),
  ].join(", ");
};

/** What an entry did and to what, a line for each part of it. */
export const detailsOf = (entry: Entry): ReadonlyArray<string> => {
  const { kind, account, amount, earmark, otherEarmark, otherSide, reverses } = entry;
  const { contact, debt, name, target, deadline, homeCurrencies, timeZone } = entry;
  const { distribution, plan } = entry;
  const lines: Array<string> = [];
  const thing = account ?? plan ?? entry.bucket ?? entry.goal;
  // Only these can go either way.
  const isSigned = kind === "reversal" || kind === "reconciliation" || kind === "debtEntryReversed";
  const sign = isSigned ? "exceptZero" : "auto";
  if (account !== undefined && amount !== undefined) {
    lines.push(`${account.name}: ${money(amount, account, sign)}`);
  } else if (thing !== undefined) {
    lines.push(thing.name);
  }
  if (debt !== undefined && contact !== undefined) {
    const owed = debt.direction === "owedToUser" ? "owed to you" : "owed by you";
    const onDebt = account === undefined ? amount : debt.amount;
    const moved = onDebt === undefined ? "" : `: ${money(onDebt, debt, sign)}`;
    lines.push(`Debt with ${contact.name}, ${owed}${moved}`);
  } else if (contact !== undefined) {
    lines.push(contact.name);
  }
  if (account !== undefined) {
    if (earmark !== undefined) lines.push(purposeChange(earmark, account));
    if (otherEarmark !== undefined) lines.push(purposeChange(otherEarmark, account));
    if (distribution !== undefined) {
      if (plan !== undefined) lines.push(`Plan ${plan.name}`);
      for (const line of distribution.earmarks) lines.push(purposeChange(line, account));
      for (const line of distribution.debts) {
        const paid = money(line.amount, account);
        const asked = line.asked === undefined ? "" : ` of ${money(line.asked, account)}`;
        lines.push(`Debt with ${line.contact?.name ?? line.debtId}: ${paid}${asked}`);
      }
    }
  }
  if (otherSide !== undefined) {
    const { currency, decimals } = otherSide;
    lines.push(
      currency === undefined || decimals === undefined
        ? `Other side: ${otherSide.name}`
        : `Other side: ${otherSide.name}, ${money(otherSide.amount, { currency, decimals }, sign)}`,
    );
  }
  if (reverses !== undefined) lines.push(`Reverses ${reverses}`);
  if (name !== undefined) lines.push(`Name: ${change(name.before, name.after)}`);
  if (target !== undefined) {
    const { before, after } = target;
    lines.push(
      `Target: ${change(before === null ? undefined : money(before.amount, before), money(after.amount, after))}`,
    );
  }
  if (entry.lines !== undefined && plan !== undefined) {
    const { before, after } = entry.lines;
    if (before !== null) lines.push(`Before: ${planLines(before, plan)}`);
    lines.push(`Lines: ${planLines(after, plan)}`);
  }
  if (deadline !== undefined) {
    const { before, after } = deadline;
    lines.push(
      `Deadline: ${change(before === null ? undefined : shownDate(before), shownDate(after))}`,
    );
  }
  if (homeCurrencies !== undefined) {
    lines.push(change(listed(homeCurrencies.before), listed(homeCurrencies.after)));
  }
  if (timeZone !== undefined) lines.push(change(timeZone.before ?? undefined, timeZone.after));
  return lines;
};
