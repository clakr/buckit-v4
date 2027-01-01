import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { whole } from "../Amount.ts";
import { Bucket, isUsedIn, ownBucket } from "../Bucket/Bucket.aggregate.ts";
import { BucketUsedInAccount } from "../Bucket/BucketUsedInAccount.event.ts";
import { todayFor } from "../CalendarDate.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentTimeZone } from "../CurrentTimeZone.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { entryOf } from "../Entry.ts";
import { noteOf, recorded } from "../recorded.ts";
import { Account, accountFor } from "./Account.aggregate.ts";
import { EarmarkMoney, MoneyEarmarked, UnallocatedFundsExceeded } from "./EarmarkMoney.command.ts";
import { heldFor } from "./earmarks.ts";

export class Earmarking extends Domain.Decision(EarmarkMoney, {
  reads: { account: Account, bucket: Bucket },
  keyOf: (cmd) => ({ account: cmd.accountId, bucket: cmd.bucketId }),
  decide: Effect.fn(function* ({ account, bucket }, cmd, { now }) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    const today = todayFor(yield* CurrentTimeZone, now);
    const state = accountFor(account.state, cmd, userId, today);
    if (state._tag !== "Open") return yield* state;
    const owned = ownBucket(bucket.state, cmd.bucketId, userId);
    if (owned._tag !== "Open") return yield* owned;
    const unallocated = state.balance - state.earmarked;
    if (cmd.amount > unallocated) {
      return yield* new UnallocatedFundsExceeded({ unallocated, amount: cmd.amount });
    }
    return [
      account.record(
        new MoneyEarmarked({
          bucketId: cmd.bucketId,
          amount: cmd.amount,
          heldAfter: heldFor(state.earmarks, cmd.bucketId) + whole(cmd.amount),
          earmarkedAfter: state.earmarked + whole(cmd.amount),
          ...entryOf(cmd, userId, agentId),
        }),
      ),
      ...(isUsedIn(owned.accounts, account.id)
        ? []
        : [bucket.record(new BucketUsedInAccount({ accountId: account.id }))]),
    ];
  }),
  reply: (_, events) => {
    const earmarked = recorded(events, "MoneyEarmarked");
    const { bucketId, amount, date } = earmarked;
    return { command: "EarmarkMoney", input: { bucketId, amount, date, ...noteOf(earmarked) } };
  },
  transitions: {
    AnEarmarkNeverExceedsUnallocatedFunds: ({ before, after, command }) =>
      before.account._tag === "Open" &&
      after.account._tag === "Open" &&
      after.account.balance === before.account.balance &&
      after.account.earmarked === before.account.earmarked + whole(command.amount) &&
      after.account.earmarked <= after.account.balance,
    AnEarmarkIsForAnOpenBucketOfTheUser: Effect.fn(function* ({ before }) {
      return before.bucket._tag === "Open" && before.bucket.ownerId === (yield* CurrentUser);
    }),
  },
}) {}
