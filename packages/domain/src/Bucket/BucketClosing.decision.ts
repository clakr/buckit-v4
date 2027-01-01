import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { Account } from "../Account/Account.aggregate.ts";
import type { AccountId } from "../Account/Account.id.ts";
import { DateBeforeOpening } from "../Account/DateBeforeOpening.rejection.ts";
import { EarmarkReleased } from "../Account/EarmarkReleased.event.ts";
import { heldFor } from "../Account/earmarks.ts";
import { isAfter, type Today, todayFor } from "../CalendarDate.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentTimeZone } from "../CurrentTimeZone.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { DatePassed } from "../DatePassed.rejection.ts";
import { dateRefusal, entryOf } from "../Entry.ts";
import { NameChanged } from "../NameChanged.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { Bucket, ownBucket } from "./Bucket.aggregate.ts";
import { BucketClosedInAccount } from "./BucketClosedInAccount.event.ts";
import { BucketNameClaim } from "./BucketNameClaim.aggregate.ts";
import { bucketNameClaimId } from "./BucketNameClaim.id.ts";
import { BucketNameFreed } from "./BucketNameFreed.event.ts";
import {
  BucketClosed,
  BucketStillHolds,
  BucketAccountsDiffer,
  CloseBucket,
} from "./CloseBucket.command.ts";

export const areSameAccounts = (given: ReadonlyArray<AccountId>, used: ReadonlyArray<AccountId>) =>
  given.length === used.length && used.every((accountId) => given.includes(accountId));

/** Why money can't be released on this date, as part of closing its bucket. */
const releaseRefusal = (date: string, openings: ReadonlyArray<string>, today: Today) => {
  const refusal = dateRefusal(date, today);
  if (refusal !== undefined) return refusal;
  const { earliest } = today;
  if (isAfter(earliest, date)) return new DatePassed({ date, earliest });
  const opened = openings.find((opening) => isAfter(opening, date));
  return opened === undefined ? undefined : new DateBeforeOpening({ date, opened });
};

export class BucketClosing extends Domain.Decision(CloseBucket, {
  reads: { bucket: Bucket, claim: BucketNameClaim, accounts: Account },
  keyOf: (cmd: CloseBucket) => ({
    bucket: cmd.bucketId,
    claim: bucketNameClaimId(cmd.ownerId, cmd.currentName),
    accounts: cmd.accountIds,
  }),
  decide: Effect.fn(function* ({ bucket, claim, accounts }, cmd, { now }) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    if (cmd.ownerId !== userId) return yield* new NotOwner();
    const own = ownBucket(bucket.state, bucket.id, userId);
    if (own._tag === "BucketNotFound") return yield* own;
    // Checked for a closed bucket too: a repeated request is recognised only when it names the same
    // accounts as the first time, and this refusal is how its sender gets them.
    const used = bucket.state._tag === "Uncreated" ? [] : bucket.state.accounts;
    if (!areSameAccounts(cmd.accountIds, used)) {
      return yield* new BucketAccountsDiffer({ accountIds: used });
    }
    if (own._tag !== "Open") return yield* own;
    if (claim.state._tag !== "Claimed" || claim.state.bucketId !== bucket.id) {
      return yield* new NameChanged({ name: own.name });
    }
    const open = accounts.flatMap((account) =>
      account.state._tag === "Open"
        ? [{ account, state: account.state, held: heldFor(account.state.earmarks, bucket.id) }]
        : [],
    );
    const holding = open.filter(({ held }) => held !== 0);
    const { date } = cmd;
    if (holding.length > 0) {
      if (date === undefined) {
        return yield* new BucketStillHolds({
          accountIds: holding.map(({ account }) => account.id),
        });
      }
      const refusal = releaseRefusal(
        date,
        holding.map(({ state }) => state.opened),
        todayFor(yield* CurrentTimeZone, now),
      );
      if (refusal !== undefined) return yield* refusal;
    }
    return [
      ...open.flatMap(({ account, state, held }) => [
        ...(held === 0 || date === undefined
          ? []
          : [
              account.record(
                new EarmarkReleased({
                  bucketId: bucket.id,
                  amount: held,
                  heldAfter: 0,
                  earmarkedAfter: state.earmarked - held,
                  ...entryOf({ date }, userId, agentId),
                }),
              ),
            ]),
        account.record(new BucketClosedInAccount({ bucketId: bucket.id })),
      ]),
      bucket.record(new BucketClosed({ ownerId: cmd.ownerId, userId, agentId })),
      claim.record(new BucketNameFreed({ bucketId: bucket.id })),
    ];
  }),
  reply: (_, events) => {
    const released = events.find((event) => event._tag === "EarmarkReleased");
    return {
      command: "CloseBucket",
      input: released === undefined ? {} : { date: released.date },
    };
  },
  transitions: {
    AClosedBucketHoldsNothingInAnyAccount: ({ after, command }) =>
      after.bucket._tag === "Closed" &&
      after.accounts.every(
        (account) => account._tag !== "Open" || heldFor(account.earmarks, command.bucketId) === 0,
      ),
    AClosedBucketFreesItsName: ({ after }) => after.claim._tag === "Free",
    ABucketIsClosedOnlyByItsOwner: Effect.fn(function* ({ before }) {
      return before.bucket._tag === "Open" && before.bucket.ownerId === (yield* CurrentUser);
    }),
  },
}) {}
