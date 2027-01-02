import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { whole } from "../Amount.ts";
import { Bucket } from "../Bucket/Bucket.aggregate.ts";
import { BucketUsedInAccount } from "../Bucket/BucketUsedInAccount.event.ts";
import { todayFor } from "../CalendarDate.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentTimeZone } from "../CurrentTimeZone.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { entryOf } from "../Entry.ts";
import { Goal } from "../Goal/Goal.aggregate.ts";
import { GoalUsedInAccount } from "../Goal/GoalUsedInAccount.event.ts";
import { NotOnePurpose } from "../NotOnePurpose.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { isNoPurpose, isSamePurpose, isTwoPurposes, purposeOf } from "../Purpose.ts";
import { noteOf, recorded } from "../recorded.ts";
import { isOn } from "../Sharing/members.ts";
import { Account, accountFor } from "./Account.aggregate.ts";
import { closedRefusal, heldFor, heldWith } from "./earmarks.ts";
import { EarmarkMoved, MoveEarmark, SamePurpose } from "./MoveEarmark.command.ts";
import { partOfUser } from "./parts.ts";
import { EarmarkExceeded } from "./ReleaseEarmark.command.ts";
import { bucketNamedBy, goalNamedBy, usableOpenPurpose } from "./usablePurpose.ts";
import { isUsedIn } from "./usedAccounts.ts";

const fromOf = ({ fromBucketId, fromGoalId }: MoveEarmark) =>
  purposeOf({ bucketId: fromBucketId, goalId: fromGoalId });

const toOf = ({ toBucketId, toGoalId }: MoveEarmark) =>
  purposeOf({ bucketId: toBucketId, goalId: toGoalId });

export class EarmarkMoving extends Domain.Decision(MoveEarmark, {
  reads: { account: Account, toBuckets: Bucket, toGoals: Goal },
  keyOf: (cmd: MoveEarmark) => ({
    account: cmd.accountId,
    toBuckets: bucketNamedBy(toOf(cmd)),
    toGoals: goalNamedBy(toOf(cmd)),
  }),
  decide: Effect.fn(function* ({ account, toBuckets, toGoals }, cmd, { now }) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    const today = todayFor(yield* CurrentTimeZone, now);
    const state = accountFor(account.state, cmd, userId, today);
    if (state._tag !== "Open") return yield* state;
    const from = fromOf(cmd);
    const to = toOf(cmd);
    const shared = usableOpenPurpose({ buckets: toBuckets, goals: toGoals }, userId);
    if (shared._tag !== "Open") return yield* shared;
    if (isNoPurpose(from) || isTwoPurposes(from)) return yield* new NotOnePurpose();
    if (isSamePurpose(from, to)) return yield* new SamePurpose();
    const closed = closedRefusal(state.closedBuckets, from);
    if (closed !== undefined) return yield* closed;
    const setAsideBy = cmd.setAsideBy ?? userId;
    if (setAsideBy !== userId && state.ownerId !== userId) return yield* new NotOwner();
    const held = heldFor(state.earmarks, from);
    // The proof doesn't look inside the part, but has to see that it is never more than is held.
    const part = Math.min(partOfUser(state, from, held, setAsideBy), held);
    if (cmd.amount > part) {
      return yield* new EarmarkExceeded({ ...from, held: part, amount: cmd.amount });
    }
    return [
      account.record(
        new EarmarkMoved({
          amount: cmd.amount,
          from: {
            ...from,
            heldAfter: heldWith(state.earmarks, { ...from, change: 0 - whole(cmd.amount) }),
            ...(setAsideBy === userId
              ? {}
              : { parts: [{ userId: setAsideBy, change: 0 - whole(cmd.amount) }] }),
          },
          to: {
            ...to,
            heldAfter: heldWith(state.earmarks, { ...to, change: whole(cmd.amount) }),
          },
          ...entryOf(cmd, userId, agentId),
        }),
      ),
      ...(isUsedIn(shared.accounts, account.id)
        ? []
        : [
            ...toBuckets.map((one) =>
              one.record(new BucketUsedInAccount({ accountId: account.id })),
            ),
            ...toGoals.map((one) => one.record(new GoalUsedInAccount({ accountId: account.id }))),
          ]),
    ];
  }),
  reply: (_, events) => {
    const moved = recorded(events, "EarmarkMoved");
    const { from, to, amount, date } = moved;
    return {
      command: "MoveEarmark",
      input: {
        ...(from.bucketId === undefined ? {} : { fromBucketId: from.bucketId }),
        ...(from.goalId === undefined ? {} : { fromGoalId: from.goalId }),
        ...(to.bucketId === undefined ? {} : { toBucketId: to.bucketId }),
        ...(to.goalId === undefined ? {} : { toGoalId: to.goalId }),
        ...(from.parts?.[0] === undefined ? {} : { setAsideBy: from.parts[0].userId }),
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
    AMoveNeverTakesMoreThanIsHeld: ({ before, command }) =>
      before.account._tag === "Open" &&
      !isSamePurpose(fromOf(command), toOf(command)) &&
      whole(command.amount) <= heldFor(before.account.earmarks, fromOf(command)),
    AnEarmarkMovesToAnOpenBucketOrGoalThatTheUserIsOn: Effect.fn(function* ({ before }) {
      const userId = yield* CurrentUser;
      const to = [...before.toBuckets, ...before.toGoals];
      return to.length === 1 && to.every((one) => one._tag === "Open" && isOn(one, userId));
    }),
  },
}) {}
