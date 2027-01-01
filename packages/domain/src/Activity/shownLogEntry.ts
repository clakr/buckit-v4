import type { AccountSummaryState } from "../Account/AccountSummary.view.ts";
import type { EarmarkChange } from "../Account/earmarks.ts";
import { recordedEntry } from "../Account/recordedEntry.ts";
import type { NamedBucket } from "../Bucket/NamedBucket.ts";
import type { PastEvent } from "../History/recordedEvents.ts";
import type { ActivityLogEntry } from "./ActivityLogEntry.ts";

type Event = PastEvent["event"];
type Kind = Event["_tag"];

/** What buckit records for itself next to a change, which isn't a change of its own. */
export const internalKinds = [
  "AccountNameClaimed",
  "AccountNameFreed",
  "BucketNameClaimed",
  "BucketNameFreed",
  "BucketUsedInAccount",
  "BucketClosedInAccount",
] as const satisfies ReadonlyArray<Kind>;

const isInternal = (
  event: Event,
): event is Extract<Event, { readonly _tag: (typeof internalKinds)[number] }> =>
  internalKinds.some((kind) => kind === event._tag);

const replaced: { readonly [K in Kind]?: ReadonlyArray<Kind> } = {
  AccountRenamed: ["AccountOpened", "AccountRenamed"],
  BucketRenamed: ["BucketCreated", "BucketRenamed"],
  HomeCurrencySet: ["HomeCurrencySet", "HomeCurrenciesSet"],
  HomeCurrenciesSet: ["HomeCurrencySet", "HomeCurrenciesSet"],
  TimeZoneSet: ["TimeZoneSet"],
};

/** The kinds of event that can hold what this one replaced. */
export const replacedBy = ({ event }: PastEvent): ReadonlyArray<Kind> => replaced[event._tag] ?? [];

const nameIn = (event: Event | undefined) =>
  event !== undefined && "name" in event ? event.name : undefined;

const homeCurrenciesIn = (event: Event | undefined) => {
  if (event?._tag === "HomeCurrencySet") return [event.currency];
  return event?._tag === "HomeCurrenciesSet"
    ? event.homeCurrencies.map(({ currency }) => currency)
    : [];
};

interface Known {
  readonly accounts: ReadonlyArray<typeof AccountSummaryState.Type>;
  readonly buckets: ReadonlyArray<typeof NamedBucket.Type>;
  /** The events that hold what others replaced, each thing's own in order. */
  readonly earlier: ReadonlyArray<PastEvent>;
}

/** A recorded event as the activity log shows it, or nothing for one that is internal. */
export const shownLogEntry = (
  past: PastEvent,
  { accounts, buckets, earlier }: Known,
): typeof ActivityLogEntry.Type | undefined => {
  const { stream, place, recordedAt, event } = past;
  const id = stream.slice(stream.indexOf("/") + 1);
  const before = earlier.findLast(
    (one) =>
      one.stream === stream && one.place < place && replacedBy(past).includes(one.event._tag),
  )?.event;

  const named = (account: typeof AccountSummaryState.Type) => {
    const { accountId, name, currency, decimals } = account;
    return { accountId, name, currency, decimals };
  };
  const ownAccount = accounts.find(({ accountId }) => accountId === id);
  const ownBucket = buckets.find(({ bucketId }) => bucketId === id);
  const account = ownAccount === undefined ? {} : { account: named(ownAccount) };
  const bucket =
    ownBucket === undefined
      ? {}
      : { bucket: { bucketId: ownBucket.bucketId, name: ownBucket.name } };
  const changed = ({ bucketId, change }: typeof EarmarkChange.Type) => ({
    bucketId,
    // The ID stands in for a name that hasn't reached its view yet.
    name: buckets.find((one) => one.bucketId === bucketId)?.name ?? bucketId,
    change,
  });

  if (isInternal(event)) return undefined;
  const by = { recordedAt, userId: event.userId, agentId: event.agentId };
  switch (event._tag) {
    case "AccountRenamed":
      return {
        kind: "accountRenamed",
        ...account,
        name: { before: nameIn(before) ?? id, after: event.name },
        ...by,
      };
    case "AccountClosed":
      return { kind: "accountClosed", ...account, ...by };
    case "BucketCreated":
      return { kind: "bucketCreated", ...bucket, ...by };
    case "BucketRenamed":
      return {
        kind: "bucketRenamed",
        ...bucket,
        name: { before: nameIn(before) ?? id, after: event.name },
        ...by,
      };
    case "BucketClosed":
      return { kind: "bucketClosed", ...bucket, ...by };
    case "HomeCurrencySet":
    case "HomeCurrenciesSet":
      return {
        kind: "homeCurrenciesSet",
        homeCurrencies: { before: homeCurrenciesIn(before), after: homeCurrenciesIn(event) },
        ...by,
      };
    case "TimeZoneSet":
      return {
        kind: "timeZoneSet",
        timeZone: {
          before: before?._tag === "TimeZoneSet" ? before.timeZone : null,
          after: event.timeZone,
        },
        ...by,
      };
  }
  if (ownAccount === undefined) return undefined;
  const { accountId, earmark, otherEarmark, otherSide, ...entry } = recordedEntry(event, {
    accountId: ownAccount.accountId,
    place,
    recordedAt,
  });
  const other = accounts.find((one) => one.accountId === otherSide?.accountId);
  return {
    ...entry,
    ...account,
    ...(earmark === undefined ? {} : { earmark: changed(earmark) }),
    ...(otherEarmark === undefined ? {} : { otherEarmark: changed(otherEarmark) }),
    ...(otherSide === undefined
      ? {}
      : {
          otherSide: {
            ...otherSide,
            ...(other === undefined ? { name: otherSide.accountId } : named(other)),
          },
        }),
  };
};
