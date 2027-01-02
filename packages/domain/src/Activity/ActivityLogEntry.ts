import * as Schema from "effect/Schema";
import { EntryId } from "../Account/Entry.id.ts";
import { AccountEntry, DistributionChange, entryKinds } from "../Account/EntryStore.ts";
import { NamedAccount } from "../Account/NamedAccount.ts";
import { NamedOtherSide } from "../Account/namedOtherSide.ts";
import { partsField } from "../Account/parts.ts";
import { AgentId } from "../Agent.id.ts";
import { Amount } from "../Amount.ts";
import { NamedBucket } from "../Bucket/NamedBucket.ts";
import { CalendarDate } from "../CalendarDate.ts";
import { NamedContact } from "../Contact/NamedContact.ts";
import { Currency } from "../Currency.ts";
import { DebtId } from "../Debt/Debt.id.ts";
import { debtEntryKinds } from "../Debt/debtEntry.ts";
import { Direction } from "../Debt/debtFields.ts";
import { DistributedPayment } from "../Distribution/lines.ts";
import { DistributionPlanId } from "../DistributionPlan/DistributionPlan.id.ts";
import { NamedLines } from "../DistributionPlan/shownDistributionPlan.ts";
import { NamedGoal } from "../Goal/NamedGoal.ts";
import { Target } from "../Goal/target.ts";
import { privateField, NamedPurpose } from "../namedPurpose.ts";
import { Person } from "../People.ts";
import { unitFields } from "../perCurrency.ts";
import { UserId } from "../User.id.ts";

const { amount, date, note, reverses } = AccountEntry.fields;

const ChangedPurpose = Schema.Struct({ ...NamedPurpose.fields, change: Amount, ...partsField });

/** An entry as the activity log shows it, whether it was recorded on an account or not. */
export const ActivityLogEntry = Schema.Struct({
  kind: Schema.Literals([
    ...entryKinds,
    "accountRenamed",
    "accountClosed",
    "bucketCreated",
    "bucketRenamed",
    "bucketClosed",
    "goalCreated",
    "goalRenamed",
    "goalChanged",
    "goalAchieved",
    "goalAbandoned",
    "contactCreated",
    "contactRenamed",
    ...debtEntryKinds,
    "distributionPlanCreated",
    "distributionPlanRenamed",
    "distributionPlanChanged",
    "distributionPlanClosed",
    "homeCurrenciesSet",
    "timeZoneSet",
    "memberInvited",
    "invitationCancelled",
    "invitationDeclined",
    "memberJoined",
    "memberLeft",
    "ownershipHandedOver",
  ]).annotate({ description: "What changed. An account opens with its openingBalance." }),
  entryId: Schema.optionalKey(EntryId).annotate({
    description:
      "For an entry of an account or a debt, its ID, the same one that list_entries and read_debt show.",
  }),
  account: Schema.optionalKey(Schema.Struct({ ...NamedAccount.fields, ...unitFields })).annotate({
    description:
      "The account it was recorded on, with the name it has now. Amounts are in its currency.",
  }),
  bucket: Schema.optionalKey(NamedBucket).annotate({
    description:
      "The bucket that was created, renamed, closed or shared, with the name it has now.",
  }),
  goal: Schema.optionalKey(NamedGoal).annotate({
    description:
      "The goal that was created, renamed, changed, achieved, abandoned or shared, with the name it has now.",
  }),
  amount: Schema.optionalKey(amount),
  earmark: Schema.optionalKey(ChangedPurpose).annotate({
    description:
      "What the entry did to a bucket or goal: above zero when it set money aside, below when it took some back.",
  }),
  otherEarmark: Schema.optionalKey(ChangedPurpose).annotate({
    description:
      "What the entry did to a second bucket or goal, for an earmark move or the reversal of one: there, `earmark` is the one the money moved to and this is where it came from.",
  }),
  otherSide: Schema.optionalKey(NamedOtherSide).annotate({
    description:
      "For a transfer or the reversal of one, its entry on the other account. For an entry of a debt that went through an account, the entry there. The log shows that one by itself too.",
  }),
  contact: Schema.optionalKey(NamedContact).annotate({
    description:
      "The contact that was created or renamed, or that a debt is with, with the name they have now.",
  }),
  debt: Schema.optionalKey(
    Schema.Struct({
      debtId: DebtId,
      direction: Direction,
      ...unitFields,
      entryId: Schema.optionalKey(EntryId),
      amount: Schema.optionalKey(Amount),
    }),
  ).annotate({
    description:
      "The debt that the entry is part of. For an entry of the debt itself, amounts are in its currency. For one on an account, this also has the debt's own entry and its amount. The log shows that one by itself too.",
  }),
  privateDebt: Schema.optionalKey(Schema.Literal(true)).annotate({
    description:
      "True when the entry is part of someone else's debt, which isn't shared with the user.",
  }),
  person: Schema.optionalKey(
    Schema.Struct({
      email: Schema.String,
      userId: Schema.optionalKey(UserId),
      name: Schema.optionalKey(Schema.String),
    }),
  ).annotate({
    description:
      "Who was invited, joined, declined or left. They were removed when someone else made the entry. For ownership that was handed over, the new owner.",
  }),
  distribution: Schema.optionalKey(
    Schema.Struct({
      earmarks: Schema.Array(
        Schema.Struct({
          ...DistributionChange.fields,
          ...NamedPurpose.fields,
        }),
      ),
      debts: Schema.Array(
        Schema.Struct({
          ...DistributedPayment.fields,
          contact: Schema.optionalKey(NamedContact),
          private: privateField,
        }),
      ),
    }),
  ).annotate({
    description:
      "For a distribution or the reversal of one, what it did to buckets, goals and debts. The log shows each payment on a debt by itself too.",
  }),
  plan: Schema.optionalKey(
    Schema.Struct({ planId: DistributionPlanId, name: Schema.String, ...unitFields }),
  ).annotate({
    description:
      "The distribution plan that was created, renamed, changed or closed, or that a distribution used, with the name it has now.",
  }),
  lines: Schema.optionalKey(
    Schema.Struct({ before: Schema.NullOr(NamedLines), after: NamedLines }),
  ).annotate({
    description:
      "For a new or a changed distribution plan, its lines before, null for a new one, and after. Amounts are in the plan's currency.",
  }),
  reverses,
  name: Schema.optionalKey(Schema.Struct({ before: Schema.String, after: Schema.String })).annotate(
    { description: "For a rename, the name before and after it." },
  ),
  target: Schema.optionalKey(
    Schema.Struct({ before: Schema.NullOr(Target), after: Target }),
  ).annotate({
    description:
      "For a new goal or a changed target, the target before, null for a new goal, and after.",
  }),
  deadline: Schema.optionalKey(
    Schema.Struct({ before: Schema.NullOr(CalendarDate), after: CalendarDate }),
  ).annotate({
    description:
      "For a new goal or a changed deadline, the deadline before, null for a new goal, and after.",
  }),
  homeCurrencies: Schema.optionalKey(
    Schema.Struct({ before: Schema.Array(Currency), after: Schema.Array(Currency) }),
  ).annotate({ description: "For a change of home currencies, all of them before and after it." }),
  timeZone: Schema.optionalKey(
    Schema.Struct({ before: Schema.NullOr(Schema.String), after: Schema.String }),
  ).annotate({
    description: "For a change of time zone, the one before, null when there was none, and after.",
  }),
  date: Schema.optionalKey(date).annotate({
    description:
      "The date it happened, for an entry of an account or a debt. Anything else happened when it was recorded.",
  }),
  recordedAt: Schema.String,
  userId: UserId,
  madeBy: Schema.optionalKey(Person).annotate({
    description: "Who made the entry, when that isn't the user.",
  }),
  agentId: AgentId,
  note,
});
