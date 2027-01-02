import type * as Aggregate from "@alchemy.run/domain/Aggregate";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { Account } from "../Account/Account.aggregate.ts";
import { AccountId } from "../Account/Account.id.ts";
import { AccountNameClaim } from "../Account/AccountNameClaim.aggregate.ts";
import { AccountNameClaimId } from "../Account/AccountNameClaim.id.ts";
import { Bucket } from "../Bucket/Bucket.aggregate.ts";
import { BucketId } from "../Bucket/Bucket.id.ts";
import { BucketNameClaim } from "../Bucket/BucketNameClaim.aggregate.ts";
import { BucketNameClaimId } from "../Bucket/BucketNameClaim.id.ts";
import { Contact } from "../Contact/Contact.aggregate.ts";
import { ContactId } from "../Contact/Contact.id.ts";
import { ContactNameClaim } from "../Contact/ContactNameClaim.aggregate.ts";
import { ContactNameClaimId } from "../Contact/ContactNameClaim.id.ts";
import { Debt } from "../Debt/Debt.aggregate.ts";
import { DebtId } from "../Debt/Debt.id.ts";
import { DistributionPlan } from "../DistributionPlan/DistributionPlan.aggregate.ts";
import { DistributionPlanId } from "../DistributionPlan/DistributionPlan.id.ts";
import { DistributionPlanNameClaim } from "../DistributionPlan/DistributionPlanNameClaim.aggregate.ts";
import { DistributionPlanNameClaimId } from "../DistributionPlan/DistributionPlanNameClaim.id.ts";
import { Goal } from "../Goal/Goal.aggregate.ts";
import { GoalId } from "../Goal/Goal.id.ts";
import { GoalNameClaim } from "../Goal/GoalNameClaim.aggregate.ts";
import { GoalNameClaimId } from "../Goal/GoalNameClaim.id.ts";
import { Settings } from "../Settings/Settings.aggregate.ts";
import { UserId } from "../User.id.ts";
import { RecordedAt, recordedEvents } from "./recordedEvents.ts";

/** The next events of one thing, as a backup holds them. */
export const PastEventBatch = Schema.Struct({
  stream: Schema.String,
  /** How many of its events were restored before these. */
  restored: Schema.Int,
  events: Schema.Array(Schema.Struct({ recordedAt: RecordedAt, event: Schema.Unknown })),
});

const decoded = Effect.fn(function* <
  Event extends Schema.Top & { readonly DecodingServices: never },
>(event: Event, events: (typeof PastEventBatch.Type)["events"]) {
  const decode = Schema.decodeUnknownEffect(event);
  return yield* Effect.forEach(events, (past) =>
    Effect.map(decode(past.event), (one) => ({
      event: one,
      at: DateTime.makeUnsafe(past.recordedAt),
    })),
  );
});

/**
 * Records past events again, each with its own time and place. A thing that isn't exactly where the
 * batch starts refuses it, unless it is the same batch again, which is recorded once.
 */
export const restoreHistory = Effect.fn(function* ({
  stream,
  restored,
  events,
}: typeof PastEventBatch.Type) {
  const options: Aggregate.ImportOptions = {
    commandId: `restore:${restored}-${restored + events.length}`,
    expectedVersion: restored,
  };
  const slash = stream.indexOf("/");
  const kind = stream.slice(0, slash);
  const id = stream.slice(slash + 1);
  switch (kind) {
    case "Account": {
      const past = yield* decoded(Schema.Union(recordedEvents.Account), events);
      return yield* (yield* Account).import(AccountId.make(id), past, options);
    }
    case "AccountNameClaim": {
      const past = yield* decoded(Schema.Union(recordedEvents.AccountNameClaim), events);
      return yield* (yield* AccountNameClaim).import(AccountNameClaimId.make(id), past, options);
    }
    case "Bucket": {
      const past = yield* decoded(Schema.Union(recordedEvents.Bucket), events);
      return yield* (yield* Bucket).import(BucketId.make(id), past, options);
    }
    case "BucketNameClaim": {
      const past = yield* decoded(Schema.Union(recordedEvents.BucketNameClaim), events);
      return yield* (yield* BucketNameClaim).import(BucketNameClaimId.make(id), past, options);
    }
    case "Goal": {
      const past = yield* decoded(Schema.Union(recordedEvents.Goal), events);
      return yield* (yield* Goal).import(GoalId.make(id), past, options);
    }
    case "GoalNameClaim": {
      const past = yield* decoded(Schema.Union(recordedEvents.GoalNameClaim), events);
      return yield* (yield* GoalNameClaim).import(GoalNameClaimId.make(id), past, options);
    }
    case "Contact": {
      const past = yield* decoded(Schema.Union(recordedEvents.Contact), events);
      return yield* (yield* Contact).import(ContactId.make(id), past, options);
    }
    case "ContactNameClaim": {
      const past = yield* decoded(Schema.Union(recordedEvents.ContactNameClaim), events);
      return yield* (yield* ContactNameClaim).import(ContactNameClaimId.make(id), past, options);
    }
    case "Debt": {
      const past = yield* decoded(Schema.Union(recordedEvents.Debt), events);
      return yield* (yield* Debt).import(DebtId.make(id), past, options);
    }
    case "DistributionPlan": {
      const past = yield* decoded(Schema.Union(recordedEvents.DistributionPlan), events);
      return yield* (yield* DistributionPlan).import(DistributionPlanId.make(id), past, options);
    }
    case "DistributionPlanNameClaim": {
      const past = yield* decoded(Schema.Union(recordedEvents.DistributionPlanNameClaim), events);
      return yield* (yield* DistributionPlanNameClaim).import(
        DistributionPlanNameClaimId.make(id),
        past,
        options,
      );
    }
    case "Settings": {
      const past = yield* decoded(Schema.Union(recordedEvents.Settings), events);
      return yield* (yield* Settings).import(UserId.make(id), past, options);
    }
    default:
      return yield* Effect.die(`A backup can't hold "${stream}"`);
  }
});

/** What has to be running for its history to be restored. */
export type RestoredThings = Effect.Services<ReturnType<typeof restoreHistory>>;
