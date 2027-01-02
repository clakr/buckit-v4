import * as Domain from "@alchemy.run/domain";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { Account } from "../Account/Account.aggregate.ts";
import { AccountNameClaim } from "../Account/AccountNameClaim.aggregate.ts";
import { Bucket } from "../Bucket/Bucket.aggregate.ts";
import { BucketNameClaim } from "../Bucket/BucketNameClaim.aggregate.ts";
import { Contact } from "../Contact/Contact.aggregate.ts";
import { ContactNameClaim } from "../Contact/ContactNameClaim.aggregate.ts";
import { Debt } from "../Debt/Debt.aggregate.ts";
import { DistributionPlan } from "../DistributionPlan/DistributionPlan.aggregate.ts";
import { DistributionPlanNameClaim } from "../DistributionPlan/DistributionPlanNameClaim.aggregate.ts";
import { Goal } from "../Goal/Goal.aggregate.ts";
import { GoalNameClaim } from "../Goal/GoalNameClaim.aggregate.ts";
import { Settings } from "../Settings/Settings.aggregate.ts";
import { HistoryStore } from "./HistoryStore.ts";
import { type PastEvent, recordedEvents } from "./recordedEvents.ts";

export class AccountHistory extends Domain.Projection("AccountHistory", {
  from: [Account],
  key: Account,
  on: recordedEvents.Account,
}) {}

export class AccountNameClaimHistory extends Domain.Projection("AccountNameClaimHistory", {
  from: [AccountNameClaim],
  key: AccountNameClaim,
  on: recordedEvents.AccountNameClaim,
}) {}

export class BucketHistory extends Domain.Projection("BucketHistory", {
  from: [Bucket],
  key: Bucket,
  on: recordedEvents.Bucket,
}) {}

export class BucketNameClaimHistory extends Domain.Projection("BucketNameClaimHistory", {
  from: [BucketNameClaim],
  key: BucketNameClaim,
  on: recordedEvents.BucketNameClaim,
}) {}

export class GoalHistory extends Domain.Projection("GoalHistory", {
  from: [Goal],
  key: Goal,
  on: recordedEvents.Goal,
}) {}

export class GoalNameClaimHistory extends Domain.Projection("GoalNameClaimHistory", {
  from: [GoalNameClaim],
  key: GoalNameClaim,
  on: recordedEvents.GoalNameClaim,
}) {}

export class ContactHistory extends Domain.Projection("ContactHistory", {
  from: [Contact],
  key: Contact,
  on: recordedEvents.Contact,
}) {}

export class ContactNameClaimHistory extends Domain.Projection("ContactNameClaimHistory", {
  from: [ContactNameClaim],
  key: ContactNameClaim,
  on: recordedEvents.ContactNameClaim,
}) {}

export class DebtHistory extends Domain.Projection("DebtHistory", {
  from: [Debt],
  key: Debt,
  on: recordedEvents.Debt,
}) {}

export class DistributionPlanHistory extends Domain.Projection("DistributionPlanHistory", {
  from: [DistributionPlan],
  key: DistributionPlan,
  on: recordedEvents.DistributionPlan,
}) {}

export class DistributionPlanNameClaimHistory extends Domain.Projection(
  "DistributionPlanNameClaimHistory",
  {
    from: [DistributionPlanNameClaim],
    key: DistributionPlanNameClaim,
    on: recordedEvents.DistributionPlanNameClaim,
  },
) {}

export class SettingsHistory extends Domain.Projection("SettingsHistory", {
  from: [Settings],
  key: Settings,
  on: recordedEvents.Settings,
}) {}

/** Together, these copy everything that is recorded. */
export const histories = [
  AccountHistory,
  AccountNameClaimHistory,
  BucketHistory,
  BucketNameClaimHistory,
  GoalHistory,
  GoalNameClaimHistory,
  ContactHistory,
  ContactNameClaimHistory,
  DebtHistory,
  DistributionPlanHistory,
  DistributionPlanNameClaimHistory,
  SettingsHistory,
] as const;

interface Recorded {
  readonly event: PastEvent["event"];
  readonly envelope: { readonly stream: string; readonly seq: number; readonly at: DateTime.Utc };
}

const toStore = Effect.gen(function* () {
  const { store } = yield* HistoryStore;
  return (batch: ReadonlyArray<Recorded>) =>
    store(
      batch.map(({ event, envelope }) => ({
        stream: envelope.stream,
        place: envelope.seq,
        recordedAt: DateTime.formatIso(envelope.at),
        event,
      })),
    );
});

export const HistoryLive = Layer.mergeAll(
  AccountHistory.toLayer(toStore),
  AccountNameClaimHistory.toLayer(toStore),
  BucketHistory.toLayer(toStore),
  BucketNameClaimHistory.toLayer(toStore),
  GoalHistory.toLayer(toStore),
  GoalNameClaimHistory.toLayer(toStore),
  ContactHistory.toLayer(toStore),
  ContactNameClaimHistory.toLayer(toStore),
  DebtHistory.toLayer(toStore),
  DistributionPlanHistory.toLayer(toStore),
  DistributionPlanNameClaimHistory.toLayer(toStore),
  SettingsHistory.toLayer(toStore),
);
