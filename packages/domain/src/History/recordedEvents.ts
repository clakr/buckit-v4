import * as Schema from "effect/Schema";
import { AccountNameClaimed } from "../Account/AccountNameClaimed.event.ts";
import { AccountNameFreed } from "../Account/AccountNameFreed.event.ts";
import { AccountClosed } from "../Account/CloseAccount.command.ts";
import { MoneyEarmarked } from "../Account/EarmarkMoney.command.ts";
import { EarmarkReleased } from "../Account/EarmarkReleased.event.ts";
import { EarmarkMoved } from "../Account/MoveEarmark.command.ts";
import { AccountOpened } from "../Account/OpenAccount.command.ts";
import { PurposeLeftInAccount } from "../Account/PurposeLeftInAccount.event.ts";
import { AccountReconciled } from "../Account/ReconcileAccount.command.ts";
import { MoneyInRecorded } from "../Account/RecordMoneyIn.command.ts";
import { MoneyOutRecorded } from "../Account/RecordMoneyOut.command.ts";
import { AccountRenamed } from "../Account/RenameAccount.command.ts";
import { EntryReversed } from "../Account/ReverseEntry.command.ts";
import { TransferReceived, TransferSent } from "../Account/TransferMoney.command.ts";
import { BucketClosedInAccount } from "../Bucket/BucketClosedInAccount.event.ts";
import { BucketNameClaimed } from "../Bucket/BucketNameClaimed.event.ts";
import { BucketNameFreed } from "../Bucket/BucketNameFreed.event.ts";
import { BucketUsedInAccount } from "../Bucket/BucketUsedInAccount.event.ts";
import { BucketClosed } from "../Bucket/CloseBucket.command.ts";
import { BucketCreated } from "../Bucket/CreateBucket.command.ts";
import { BucketRenamed } from "../Bucket/RenameBucket.command.ts";
import { ContactNameClaimed } from "../Contact/ContactNameClaimed.event.ts";
import { ContactNameFreed } from "../Contact/ContactNameFreed.event.ts";
import { ContactCreated } from "../Contact/CreateContact.command.ts";
import { ContactRenamed } from "../Contact/RenameContact.command.ts";
import { DebtPaid } from "../Debt/PayDebt.command.ts";
import { DebtEntryReversed } from "../Debt/ReverseDebtEntry.command.ts";
import { DebtStarted } from "../Debt/StartDebt.command.ts";
import { DebtWrittenOff } from "../Debt/WriteOffDebt.command.ts";
import { MoneyDistributed } from "../Distribution/DistributeMoney.command.ts";
import { DistributionReversed } from "../Distribution/ReverseDistribution.command.ts";
import { DistributionPlanChanged } from "../DistributionPlan/ChangeDistributionPlan.command.ts";
import { DistributionPlanClosed } from "../DistributionPlan/CloseDistributionPlan.command.ts";
import { DistributionPlanCreated } from "../DistributionPlan/CreateDistributionPlan.command.ts";
import { DistributionPlanNameClaimed } from "../DistributionPlan/DistributionPlanNameClaimed.event.ts";
import { DistributionPlanNameFreed } from "../DistributionPlan/DistributionPlanNameFreed.event.ts";
import { DistributionPlanRenamed } from "../DistributionPlan/RenameDistributionPlan.command.ts";
import { GoalAbandoned } from "../Goal/AbandonGoal.command.ts";
import { GoalAchieved } from "../Goal/AchieveGoal.command.ts";
import { GoalChanged } from "../Goal/ChangeGoal.command.ts";
import { GoalCreated } from "../Goal/CreateGoal.command.ts";
import { GoalAbandonedInAccount } from "../Goal/GoalAbandonedInAccount.event.ts";
import { GoalNameClaimed } from "../Goal/GoalNameClaimed.event.ts";
import { GoalNameFreed } from "../Goal/GoalNameFreed.event.ts";
import { GoalUsedInAccount } from "../Goal/GoalUsedInAccount.event.ts";
import { GoalRenamed } from "../Goal/RenameGoal.command.ts";
import { HomeCurrencySet } from "../Settings/HomeCurrencySet.event.ts";
import { HomeCurrenciesSet } from "../Settings/SetHomeCurrencies.command.ts";
import { TimeZoneSet } from "../Settings/SetTimeZone.command.ts";
import { sharingEvents } from "../Sharing/sharingEvents.ts";

/** Every event each kind of thing records. An event missing here would be missing from a backup. */
export const recordedEvents = {
  Account: [
    AccountOpened,
    AccountRenamed,
    AccountClosed,
    MoneyInRecorded,
    MoneyOutRecorded,
    AccountReconciled,
    EntryReversed,
    MoneyEarmarked,
    EarmarkReleased,
    EarmarkMoved,
    BucketClosedInAccount,
    GoalAbandonedInAccount,
    TransferSent,
    TransferReceived,
    MoneyDistributed,
    DistributionReversed,
    PurposeLeftInAccount,
    ...sharingEvents,
  ],
  AccountNameClaim: [AccountNameClaimed, AccountNameFreed],
  Bucket: [BucketCreated, BucketRenamed, BucketUsedInAccount, BucketClosed, ...sharingEvents],
  BucketNameClaim: [BucketNameClaimed, BucketNameFreed],
  Goal: [
    GoalCreated,
    GoalRenamed,
    GoalChanged,
    GoalUsedInAccount,
    GoalAchieved,
    GoalAbandoned,
    ...sharingEvents,
  ],
  GoalNameClaim: [GoalNameClaimed, GoalNameFreed],
  Contact: [ContactCreated, ContactRenamed],
  ContactNameClaim: [ContactNameClaimed, ContactNameFreed],
  Debt: [DebtStarted, DebtPaid, DebtWrittenOff, DebtEntryReversed],
  DistributionPlan: [
    DistributionPlanCreated,
    DistributionPlanRenamed,
    DistributionPlanChanged,
    DistributionPlanClosed,
  ],
  DistributionPlanNameClaim: [DistributionPlanNameClaimed, DistributionPlanNameFreed],
  Settings: [HomeCurrencySet, HomeCurrenciesSet, TimeZoneSet],
} as const;

const allEvents = [
  ...recordedEvents.Account,
  ...recordedEvents.AccountNameClaim,
  ...recordedEvents.Bucket,
  ...recordedEvents.BucketNameClaim,
  ...recordedEvents.Goal,
  ...recordedEvents.GoalNameClaim,
  ...recordedEvents.Contact,
  ...recordedEvents.ContactNameClaim,
  ...recordedEvents.Debt,
  ...recordedEvents.DistributionPlan,
  ...recordedEvents.DistributionPlanNameClaim,
  ...recordedEvents.Settings,
] as const;

/** When an event was recorded, as an ISO date and time. */
export const RecordedAt = Schema.String.check(
  Schema.makeFilter((text: string) => !Number.isNaN(Date.parse(text))),
);

/** One recorded event: what happened, to which thing, in which place and when. */
export const PastEvent = Schema.Struct({
  /** The thing it happened to, such as `Account/` and its ID. */
  stream: Schema.String,
  /** Its place among the events of that thing, from 1. */
  place: Schema.Int,
  recordedAt: RecordedAt,
  event: Schema.Union(allEvents),
});
export type PastEvent = typeof PastEvent.Type;
