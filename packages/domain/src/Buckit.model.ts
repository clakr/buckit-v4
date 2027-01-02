import * as Domain from "@alchemy.run/domain";
import * as Layer from "effect/Layer";
import { Account } from "./Account/Account.aggregate.ts";
import { AccountClosing } from "./Account/AccountClosing.decision.ts";
import { AccountDetails, AccountDetailsLive } from "./Account/AccountDetails.query.ts";
import { AccountHandingOver } from "./Account/AccountHandingOver.decision.ts";
import { AccountList, AccountListLive } from "./Account/AccountList.query.ts";
import { AccountNameClaim } from "./Account/AccountNameClaim.aggregate.ts";
import { AccountOpening } from "./Account/AccountOpening.decision.ts";
import { AccountRenaming } from "./Account/AccountRenaming.decision.ts";
import { AccountSummary } from "./Account/AccountSummary.view.ts";
import { Earmarking } from "./Account/Earmarking.decision.ts";
import { EarmarkMoving } from "./Account/EarmarkMoving.decision.ts";
import { EntryIndex, EntryIndexLive } from "./Account/EntryIndex.projection.ts";
import { EntryList, EntryListLive } from "./Account/EntryList.query.ts";
import { OwnedAccounts } from "./Account/OwnedAccounts.view.ts";
import { TransferReversal } from "./Account/TransferReversal.decision.ts";
import { Transferring } from "./Account/Transferring.decision.ts";
import { ActivityLog, ActivityLogLive } from "./Activity/ActivityLog.query.ts";
import { NamedEntryList, NamedEntryListLive } from "./Activity/NamedEntryList.query.ts";
import { Bucket } from "./Bucket/Bucket.aggregate.ts";
import { BucketClosing } from "./Bucket/BucketClosing.decision.ts";
import { BucketCreation } from "./Bucket/BucketCreation.decision.ts";
import { BucketDetails, BucketDetailsLive } from "./Bucket/BucketDetails.query.ts";
import { BucketHandingOver } from "./Bucket/BucketHandingOver.decision.ts";
import { BucketList, BucketListLive } from "./Bucket/BucketList.query.ts";
import { BucketNameClaim } from "./Bucket/BucketNameClaim.aggregate.ts";
import { BucketRenaming } from "./Bucket/BucketRenaming.decision.ts";
import { BucketSummary } from "./Bucket/BucketSummary.view.ts";
import { OwnedBuckets } from "./Bucket/OwnedBuckets.view.ts";
import { Contact } from "./Contact/Contact.aggregate.ts";
import { ContactCreation } from "./Contact/ContactCreation.decision.ts";
import { ContactList, ContactListLive } from "./Contact/ContactList.query.ts";
import { ContactNameClaim } from "./Contact/ContactNameClaim.aggregate.ts";
import { ContactRenaming } from "./Contact/ContactRenaming.decision.ts";
import { OwnedContacts } from "./Contact/OwnedContacts.view.ts";
import { Debt } from "./Debt/Debt.aggregate.ts";
import { DebtDetails, DebtDetailsLive } from "./Debt/DebtDetails.query.ts";
import { DebtList, DebtListLive } from "./Debt/DebtList.query.ts";
import { DebtPaying } from "./Debt/DebtPaying.decision.ts";
import { DebtReversal } from "./Debt/DebtReversal.decision.ts";
import { DebtStarting } from "./Debt/DebtStarting.decision.ts";
import { OwnedDebts } from "./Debt/OwnedDebts.view.ts";
import { Distributing } from "./Distribution/Distributing.decision.ts";
import { DistributionReversal } from "./Distribution/DistributionReversal.decision.ts";
import { DistributionPlan } from "./DistributionPlan/DistributionPlan.aggregate.ts";
import { DistributionPlanChanging } from "./DistributionPlan/DistributionPlanChanging.decision.ts";
import { DistributionPlanClosing } from "./DistributionPlan/DistributionPlanClosing.decision.ts";
import { DistributionPlanCreation } from "./DistributionPlan/DistributionPlanCreation.decision.ts";
import {
  DistributionPlanList,
  DistributionPlanListLive,
} from "./DistributionPlan/DistributionPlanList.query.ts";
import { DistributionPlanNameClaim } from "./DistributionPlan/DistributionPlanNameClaim.aggregate.ts";
import { DistributionPlanRenaming } from "./DistributionPlan/DistributionPlanRenaming.decision.ts";
import { OwnedDistributionPlans } from "./DistributionPlan/OwnedDistributionPlans.view.ts";
import { Goal } from "./Goal/Goal.aggregate.ts";
import { GoalAbandoning } from "./Goal/GoalAbandoning.decision.ts";
import { GoalAchieving } from "./Goal/GoalAchieving.decision.ts";
import { GoalCreation } from "./Goal/GoalCreation.decision.ts";
import { GoalDetails, GoalDetailsLive } from "./Goal/GoalDetails.query.ts";
import { GoalHandingOver } from "./Goal/GoalHandingOver.decision.ts";
import { GoalList, GoalListLive } from "./Goal/GoalList.query.ts";
import { GoalNameClaim } from "./Goal/GoalNameClaim.aggregate.ts";
import { GoalRenaming } from "./Goal/GoalRenaming.decision.ts";
import { GoalSummary } from "./Goal/GoalSummary.view.ts";
import { OwnedGoals } from "./Goal/OwnedGoals.view.ts";
import { histories, HistoryLive } from "./History/History.projection.ts";
import { Overview, OverviewLive } from "./Overview/Overview.query.ts";
import { Settings } from "./Settings/Settings.aggregate.ts";
import { SettingsDetails, SettingsDetailsLive } from "./Settings/SettingsDetails.query.ts";
import { InvitationAnswering } from "./Sharing/InvitationAnswering.decision.ts";
import { InvitationCancelling } from "./Sharing/InvitationCancelling.decision.ts";
import { InvitationList, InvitationListLive } from "./Sharing/InvitationList.query.ts";
import { Invitations } from "./Sharing/Invitations.view.ts";
import { Inviting } from "./Sharing/Inviting.decision.ts";
import { MemberRemoving } from "./Sharing/MemberRemoving.decision.ts";
import { Memberships } from "./Sharing/Memberships.view.ts";

/** Every kind of thing that records events. */
export const recording = [
  Account,
  AccountNameClaim,
  Bucket,
  BucketNameClaim,
  Goal,
  GoalNameClaim,
  Contact,
  ContactNameClaim,
  Debt,
  DistributionPlan,
  DistributionPlanNameClaim,
  Settings,
] as const;

export class Buckit extends Domain.Model("Buckit", {
  aggregates: recording,
  decisions: [
    AccountOpening,
    AccountRenaming,
    AccountClosing,
    BucketCreation,
    BucketRenaming,
    BucketClosing,
    GoalCreation,
    GoalRenaming,
    GoalAchieving,
    GoalAbandoning,
    ContactCreation,
    ContactRenaming,
    DebtStarting,
    DebtPaying,
    DebtReversal,
    DistributionPlanCreation,
    DistributionPlanRenaming,
    DistributionPlanChanging,
    DistributionPlanClosing,
    Distributing,
    DistributionReversal,
    Earmarking,
    EarmarkMoving,
    Transferring,
    TransferReversal,
    Inviting,
    InvitationCancelling,
    InvitationAnswering,
    MemberRemoving,
    AccountHandingOver,
    BucketHandingOver,
    GoalHandingOver,
  ],
  views: [
    AccountSummary,
    OwnedAccounts,
    BucketSummary,
    OwnedBuckets,
    GoalSummary,
    OwnedGoals,
    Memberships,
    Invitations,
    OwnedContacts,
    OwnedDebts,
    OwnedDistributionPlans,
  ],
  projections: [EntryIndex, ...histories],
  queries: [
    AccountDetails,
    AccountList,
    EntryList,
    ActivityLog,
    NamedEntryList,
    BucketDetails,
    BucketList,
    GoalDetails,
    GoalList,
    ContactList,
    DebtDetails,
    DebtList,
    DistributionPlanList,
    InvitationList,
    Overview,
    SettingsDetails,
  ],
}) {}

export const BuckitHandlers = Layer.mergeAll(
  AccountDetailsLive,
  AccountListLive,
  EntryIndexLive,
  EntryListLive,
  ActivityLogLive,
  NamedEntryListLive,
  BucketDetailsLive,
  BucketListLive,
  GoalDetailsLive,
  GoalListLive,
  ContactListLive,
  DebtDetailsLive,
  DebtListLive,
  DistributionPlanListLive,
  HistoryLive,
  InvitationListLive,
  OverviewLive,
  SettingsDetailsLive,
);
