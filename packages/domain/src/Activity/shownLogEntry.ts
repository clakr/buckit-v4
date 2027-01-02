import type { AccountSummaryState } from "../Account/AccountSummary.view.ts";
import type { DebtSide } from "../Account/debtSide.ts";
import { changedParts, type EarmarkChange } from "../Account/earmarks.ts";
import { namedOtherSide } from "../Account/namedOtherSide.ts";
import { withReadableNote } from "../Account/privateNote.ts";
import { recordedEntry } from "../Account/recordedEntry.ts";
import { shownDebtEntry } from "../Debt/debtEntry.ts";
import type { OwnedDebt } from "../Debt/OwnedDebts.view.ts";
import { contactNamed } from "../Debt/shownDebt.ts";
import type { Lines } from "../Distribution/lines.ts";
import type { OwnedDistributionPlan } from "../DistributionPlan/OwnedDistributionPlans.view.ts";
import { type LineNames, namedLines } from "../DistributionPlan/shownDistributionPlan.ts";
import { isSameTarget } from "../Goal/target.ts";
import type { PastEvent } from "../History/recordedEvents.ts";
import { namedPurpose } from "../namedPurpose.ts";
import type { Person } from "../People.ts";
import { personWith } from "../Sharing/shownPeople.ts";
import type { UserId } from "../User.id.ts";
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
  "GoalNameClaimed",
  "GoalNameFreed",
  "GoalUsedInAccount",
  "GoalAbandonedInAccount",
  "PurposeLeftInAccount",
  "ContactNameClaimed",
  "ContactNameFreed",
  "DistributionPlanNameClaimed",
  "DistributionPlanNameFreed",
] as const satisfies ReadonlyArray<Kind>;

const isInternal = (
  event: Event,
): event is Extract<Event, { readonly _tag: (typeof internalKinds)[number] }> =>
  internalKinds.some((kind) => kind === event._tag);

const replaced: { readonly [K in Kind]?: ReadonlyArray<Kind> } = {
  AccountRenamed: ["AccountOpened", "AccountRenamed"],
  BucketRenamed: ["BucketCreated", "BucketRenamed"],
  GoalRenamed: ["GoalCreated", "GoalRenamed"],
  ContactRenamed: ["ContactCreated", "ContactRenamed"],
  DistributionPlanRenamed: ["DistributionPlanCreated", "DistributionPlanRenamed"],
  DistributionPlanChanged: ["DistributionPlanCreated", "DistributionPlanChanged"],
  GoalChanged: ["GoalCreated", "GoalChanged"],
  HomeCurrencySet: ["HomeCurrencySet", "HomeCurrenciesSet"],
  HomeCurrenciesSet: ["HomeCurrencySet", "HomeCurrenciesSet"],
  TimeZoneSet: ["TimeZoneSet"],
};

/** The kinds of event that can hold what this one replaced. */
export const replacedBy = ({ event }: PastEvent): ReadonlyArray<Kind> => replaced[event._tag] ?? [];

/** The users whose names an entry of the log needs, for this reader. */
export const usersIn = (event: Event, reader: UserId): ReadonlyArray<UserId> => {
  if (event._tag === "MemberLeft") return [event.userId, event.memberId];
  if (event._tag === "OwnershipHandedOver") return [event.userId, event.ownerId];
  if (event._tag === "MemberJoined" || event._tag === "InvitationDeclined") return [event.userId];
  return "userId" in event && event.userId !== reader ? [event.userId] : [];
};

const nameIn = (event: Event | undefined) =>
  event !== undefined && "name" in event ? event.name : undefined;

/** What a goal aimed for after an event, or nothing when it was only just created. */
const aimIn = (event: Event | undefined) =>
  event?._tag === "GoalCreated" || event?._tag === "GoalChanged" ? event : undefined;

/** The lines of a plan after an event, or nothing when it was only just created. */
const linesIn = (event: Event | undefined): Lines | undefined =>
  event?._tag === "DistributionPlanCreated" || event?._tag === "DistributionPlanChanged"
    ? { earmarks: event.earmarks, debts: event.debts }
    : undefined;

const homeCurrenciesIn = (event: Event | undefined) => {
  if (event?._tag === "HomeCurrencySet") return [event.currency];
  return event?._tag === "HomeCurrenciesSet"
    ? event.homeCurrencies.map(({ currency }) => currency)
    : [];
};

interface Known extends LineNames {
  readonly accounts: ReadonlyArray<typeof AccountSummaryState.Type>;
  readonly plans: ReadonlyArray<typeof OwnedDistributionPlan.Type>;
  /** The events that hold what others replaced, each thing's own in order. */
  readonly earlier: ReadonlyArray<PastEvent>;
  /** The IDs of the accounts, buckets and goals that the reader owns. */
  readonly owned: ReadonlyArray<string>;
  /** Who reads the log, and who the others are that made these entries. */
  readonly reader: UserId;
  readonly people: ReadonlyArray<typeof Person.Type>;
  /** Whether the reader ever shared something with the user who recorded this. */
  readonly isKnownMaker: (past: PastEvent) => boolean;
}

type LogPerson = NonNullable<(typeof ActivityLogEntry.Type)["person"]>;

/** A recorded event as the activity log shows it, or nothing for one that is internal. */
export const shownLogEntry = (
  past: PastEvent,
  { accounts, plans, earlier, owned, reader, people, isKnownMaker, ...names }: Known,
): typeof ActivityLogEntry.Type | undefined => {
  const { buckets, goals, contacts, debts } = names;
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
  const ownGoal = goals.find(({ goalId }) => goalId === id);
  const goal =
    ownGoal === undefined ? {} : { goal: { goalId: ownGoal.goalId, name: ownGoal.name } };
  const ownBucket = buckets.find(({ bucketId }) => bucketId === id);
  const ownContact = contacts.find(({ contactId }) => contactId === id);
  const contact =
    ownContact === undefined
      ? {}
      : { contact: { contactId: ownContact.contactId, name: ownContact.name } };
  const debtAndContact = (
    debt: typeof OwnedDebt.Type | undefined,
    entry?: typeof DebtSide.Type,
  ) => {
    if (debt === undefined) return {};
    const { debtId, contactId, direction, currency, decimals } = debt;
    return {
      contact: contactNamed(contacts, contactId),
      debt: {
        debtId,
        direction,
        currency,
        decimals,
        ...(entry === undefined ? {} : { entryId: entry.entryId, amount: entry.amount }),
      },
    };
  };
  const ownDebt = debts.find(({ debtId }) => debtId === id);
  const account = ownAccount === undefined ? {} : { account: named(ownAccount) };
  const bucket =
    ownBucket === undefined
      ? {}
      : { bucket: { bucketId: ownBucket.bucketId, name: ownBucket.name } };
  const changed = (earmark: typeof EarmarkChange.Type) => ({
    ...namedPurpose(earmark, { buckets, goals }),
    change: earmark.change,
    ...changedParts(earmark),
  });

  const personIn = (userId: UserId, email: string): LogPerson => {
    const known = people.find((person) => person.userId === userId);
    return { userId, email, ...(known === undefined ? {} : { name: known.name }) };
  };

  const planNamed = (planId: string | undefined) => {
    const own = plans.find((one) => one.planId === planId);
    if (own === undefined) return {};
    const { name, currency, decimals } = own;
    return { plan: { planId: own.planId, name, currency, decimals } };
  };

  if (isInternal(event)) return undefined;
  const isNamed = event.userId !== reader && isKnownMaker(past);
  const madeBy = isNamed ? { madeBy: personWith(event.userId, people) } : {};
  const by = { recordedAt, userId: event.userId, ...madeBy, agentId: event.agentId };
  const shared = (kind: (typeof ActivityLogEntry.Type)["kind"], person: LogPerson) => ({
    kind,
    ...account,
    ...bucket,
    ...goal,
    person,
    ...by,
  });
  // Only the owner sees who was invited and hasn't joined.
  const isOwner = owned.includes(id);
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
    case "GoalCreated":
    case "GoalChanged": {
      const { target, deadline } = event;
      const was = aimIn(before);
      const isNewTarget = was === undefined || !isSameTarget(was.target, target);
      return {
        kind: event._tag === "GoalCreated" ? "goalCreated" : "goalChanged",
        ...goal,
        ...(isNewTarget ? { target: { before: was?.target ?? null, after: target } } : {}),
        ...(was?.deadline === deadline
          ? {}
          : { deadline: { before: was?.deadline ?? null, after: deadline } }),
        ...by,
      };
    }
    case "GoalRenamed":
      return {
        kind: "goalRenamed",
        ...goal,
        name: { before: nameIn(before) ?? id, after: event.name },
        ...by,
      };
    case "GoalAchieved":
      return { kind: "goalAchieved", ...goal, ...by };
    case "GoalAbandoned":
      return { kind: "goalAbandoned", ...goal, ...by };
    case "ContactCreated":
      return { kind: "contactCreated", ...contact, ...by };
    case "ContactRenamed":
      return {
        kind: "contactRenamed",
        ...contact,
        name: { before: nameIn(before) ?? id, after: event.name },
        ...by,
      };
    case "DebtStarted":
    case "DebtPaid":
    case "DebtWrittenOff":
    case "DebtEntryReversed": {
      if (ownDebt === undefined) return undefined;
      const shown = shownDebtEntry(past, ownDebt.debtId, accounts);
      return shown && { ...shown, ...debtAndContact(ownDebt) };
    }
    case "DistributionPlanCreated":
    case "DistributionPlanChanged": {
      const was = linesIn(before);
      return {
        kind:
          event._tag === "DistributionPlanCreated"
            ? "distributionPlanCreated"
            : "distributionPlanChanged",
        ...planNamed(id),
        lines: {
          before: was === undefined ? null : namedLines(was, names),
          after: namedLines(event, names),
        },
        ...by,
      };
    }
    case "DistributionPlanRenamed":
      return {
        kind: "distributionPlanRenamed",
        ...planNamed(id),
        name: { before: nameIn(before) ?? id, after: event.name },
        ...by,
      };
    case "DistributionPlanClosed":
      return { kind: "distributionPlanClosed", ...planNamed(id), ...by };
    case "MemberInvited":
      return isOwner ? shared("memberInvited", { email: event.email }) : undefined;
    case "InvitationCancelled":
      return isOwner ? shared("invitationCancelled", { email: event.email }) : undefined;
    case "InvitationDeclined":
      return isOwner
        ? shared("invitationDeclined", personIn(event.userId, event.email))
        : undefined;
    case "MemberJoined":
      return shared("memberJoined", personIn(event.userId, event.email));
    case "MemberLeft":
      return shared("memberLeft", personIn(event.memberId, event.email));
    case "OwnershipHandedOver":
      return shared("ownershipHandedOver", personWith(event.ownerId, people));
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
  const { accountId, earmark, otherEarmark, otherSide, debt, distribution, ...entry } =
    withReadableNote(
      recordedEntry(event, { accountId: ownAccount.accountId, place, recordedAt }),
      { accounts, buckets, goals, debts },
      reader,
    );
  const paidOn = debts.find((one) => one.debtId === debt?.debtId);
  return {
    ...entry,
    ...madeBy,
    ...account,
    ...(earmark === undefined ? {} : { earmark: changed(earmark) }),
    ...(otherEarmark === undefined ? {} : { otherEarmark: changed(otherEarmark) }),
    ...(otherSide === undefined ? {} : { otherSide: namedOtherSide(otherSide, accounts) }),
    ...(debt !== undefined && paidOn === undefined ? { privateDebt: true as const } : {}),
    ...debtAndContact(paidOn, debt),
    ...(distribution === undefined
      ? {}
      : {
          ...planNamed(distribution.planId),
          distribution: namedLines(distribution, names),
        }),
  };
};
