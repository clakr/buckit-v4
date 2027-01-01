import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { whole } from "../Amount.ts";
import { Bucket, isUsedIn, ownBucket } from "../Bucket/Bucket.aggregate.ts";
import { BucketIsClosed } from "../Bucket/BucketIsClosed.rejection.ts";
import { BucketUsedInAccount } from "../Bucket/BucketUsedInAccount.event.ts";
import { todayFor } from "../CalendarDate.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentTimeZone } from "../CurrentTimeZone.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { entryOf } from "../Entry.ts";
import { noteOf, recorded } from "../recorded.ts";
import { Account, accountFor } from "./Account.aggregate.ts";
import { heldFor, isClosedIn } from "./earmarks.ts";
import { EarmarkMoved, MoveEarmark, SameBucket } from "./MoveEarmark.command.ts";
import { EarmarkExceeded } from "./ReleaseEarmark.command.ts";

export class EarmarkMoving extends Domain.Decision(MoveEarmark, {
  reads: { account: Account, toBucket: Bucket },
  keyOf: (cmd) => ({ account: cmd.accountId, toBucket: cmd.toBucketId }),
  decide: Effect.fn(function* ({ account, toBucket }, cmd, { now }) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    const today = todayFor(yield* CurrentTimeZone, now);
    const state = accountFor(account.state, cmd, userId, today);
    if (state._tag !== "Open") return yield* state;
    const owned = ownBucket(toBucket.state, cmd.toBucketId, userId);
    if (owned._tag !== "Open") return yield* owned;
    if (cmd.fromBucketId === cmd.toBucketId) return yield* new SameBucket();
    if (isClosedIn(state.closedBuckets, cmd.fromBucketId)) {
      return yield* new BucketIsClosed({ bucketId: cmd.fromBucketId });
    }
    const held = heldFor(state.earmarks, cmd.fromBucketId);
    if (cmd.amount > held) {
      return yield* new EarmarkExceeded({ bucketId: cmd.fromBucketId, held, amount: cmd.amount });
    }
    return [
      account.record(
        new EarmarkMoved({
          amount: cmd.amount,
          from: { bucketId: cmd.fromBucketId, heldAfter: held - whole(cmd.amount) },
          to: {
            bucketId: cmd.toBucketId,
            heldAfter: heldFor(state.earmarks, cmd.toBucketId) + whole(cmd.amount),
          },
          ...entryOf(cmd, userId, agentId),
        }),
      ),
      ...(isUsedIn(owned.accounts, account.id)
        ? []
        : [toBucket.record(new BucketUsedInAccount({ accountId: account.id }))]),
    ];
  }),
  reply: (_, events) => {
    const moved = recorded(events, "EarmarkMoved");
    const { from, to, amount, date } = moved;
    return {
      command: "MoveEarmark",
      input: {
        fromBucketId: from.bucketId,
        toBucketId: to.bucketId,
        amount,
        date,
        ...noteOf(moved),
      },
    };
  },
  transitions: {
    AMoveChangesNeitherTheBalanceNorWhatIsEarmarked: ({ before, after }) =>
      before.account._tag === "Open" &&
      after.account._tag === "Open" &&
      after.account.balance === before.account.balance &&
      after.account.earmarked === before.account.earmarked,
    AMoveNeverTakesMoreThanTheBucketHolds: ({ before, command }) =>
      before.account._tag === "Open" &&
      command.fromBucketId !== command.toBucketId &&
      whole(command.amount) <= heldFor(before.account.earmarks, command.fromBucketId),
    AnEarmarkMovesToAnOpenBucketOfTheUser: Effect.fn(function* ({ before }) {
      return before.toBucket._tag === "Open" && before.toBucket.ownerId === (yield* CurrentUser);
    }),
  },
}) {}
