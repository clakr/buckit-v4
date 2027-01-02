import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { Account, type openAccountState } from "../Account/Account.aggregate.ts";
import { EarmarkReleased } from "../Account/EarmarkReleased.event.ts";
import { heldEarmarks, heldFor } from "../Account/earmarks.ts";
import { partOfUser, partsBy, partsTaken } from "../Account/parts.ts";
import { PurposeLeftInAccount } from "../Account/PurposeLeftInAccount.event.ts";
import { areSameAccounts, canRelease, whyNotReleased } from "../Account/usedAccounts.ts";
import { Bucket } from "../Bucket/Bucket.aggregate.ts";
import { todayFor } from "../CalendarDate.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentTimeZone } from "../CurrentTimeZone.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { entryOf } from "../Entry.ts";
import { Goal } from "../Goal/Goal.aggregate.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { type Purpose, purposeOf } from "../Purpose.ts";
import { recorded } from "../recorded.ts";
import type { UserId } from "../User.id.ts";
import { MemberLeft } from "./MemberLeft.event.ts";
import { type HasMembers, isOn, usersOf } from "./members.ts";
import { NotMember } from "./NotMember.rejection.ts";
import {
  LeavingAccountsDiffer,
  LeavingReleases,
  OwnerCannotLeave,
  RemoveMember,
} from "./RemoveMember.command.ts";
import {
  sharedAccountNamedBy,
  sharedBucketNamedBy,
  sharedGoalNamedBy,
  sharedThingOf,
} from "./sharedThing.ts";
import { usableThing } from "./things.ts";

type OpenAccount = typeof openAccountState.Type;

/** What a member set aside in an account that they leave. */
const ownEarmarks = (account: OpenAccount, memberId: UserId) =>
  heldEarmarks(account.earmarks).flatMap(({ amount: held, ...purpose }) => {
    const amount = partOfUser(account, purpose, held, memberId);
    return amount === 0 ? [] : [{ purpose: purposeOf(purpose), amount, heldAfter: held - amount }];
  });

/** Whether someone who is still on a bucket or goal is on the account too. */
const isStillUsed = (account: OpenAccount, purpose: HasMembers, memberId: UserId) =>
  usersOf(purpose).some((userId) => userId !== memberId && isOn(account, userId));

export class MemberRemoving extends Domain.Decision(RemoveMember, {
  reads: { accounts: Account, buckets: Bucket, goals: Goal },
  keyOf: (cmd: RemoveMember) => ({
    accounts: cmd.accountId === undefined ? cmd.accountIds : sharedAccountNamedBy(cmd),
    buckets: sharedBucketNamedBy(cmd),
    goals: sharedGoalNamedBy(cmd),
  }),
  decide: Effect.fn(function* ({ accounts, buckets, goals }, cmd, { now }) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    const { memberId, date } = cmd;
    const thing = usableThing(
      { accounts: cmd.accountId === undefined ? [] : accounts, buckets, goals },
      userId,
    );
    if (thing._tag !== "Open" && thing._tag !== "Achieved") return yield* thing;
    if (memberId === thing.ownerId) return yield* new OwnerCannotLeave();
    if (memberId !== userId && thing.ownerId !== userId) return yield* new NotOwner();
    const member = thing.members.find((one) => one.userId === memberId);
    if (member === undefined) return yield* new NotMember({ memberId });
    const purpose: Purpose = purposeOf(cmd);
    if ("accounts" in thing && !areSameAccounts(cmd.accountIds, thing.accounts)) {
      return yield* new LeavingAccountsDiffer({ accountIds: thing.accounts });
    }
    const leaving = accounts.flatMap((account) => {
      const { state } = account;
      if (state._tag !== "Open") return [];
      if (cmd.accountId !== undefined) {
        const releases = ownEarmarks(state, memberId).map(({ amount, ...rest }) => ({
          ...rest,
          amount,
          parts: partsBy([{ userId: memberId, change: 0 - amount }], userId),
        }));
        return [{ account, state, releases, isLeft: false }];
      }
      if (isStillUsed(state, thing, memberId)) return [];
      const held = heldFor(state.earmarks, purpose);
      const parts = partsBy(partsTaken(state, purpose, held, userId, held), userId);
      const releases = held === 0 ? [] : [{ purpose, amount: held, heldAfter: 0, parts }];
      return [{ account, state, releases, isLeft: true }];
    });
    const releasing = leaving.filter(({ releases }) => releases.length > 0);
    if (releasing.length > 0) {
      if (date === undefined) {
        return yield* new LeavingReleases({
          accountIds: releasing.map(({ account }) => account.id),
        });
      }
      const openings = releasing.map(({ state }) => state.opened);
      const today = todayFor(yield* CurrentTimeZone, now);
      if (!canRelease(date, openings, today))
        return yield* Effect.fail(whyNotReleased(date, openings, today));
    }
    const left = new MemberLeft({
      ...sharedThingOf(cmd),
      memberId,
      email: member.email,
      userId,
      agentId,
    });
    return [
      ...leaving.flatMap(({ account, state, releases, isLeft }) => {
        let earmarkedAfter = state.earmarked;
        return [
          ...releases.flatMap(({ purpose, amount, heldAfter, parts }) => {
            if (date === undefined) return [];
            earmarkedAfter -= amount;
            return [
              account.record(
                new EarmarkReleased({
                  ...purpose,
                  amount,
                  ...parts,
                  heldAfter,
                  earmarkedAfter,
                  ...entryOf({ date }, userId, agentId),
                }),
              ),
            ];
          }),
          ...(isLeft ? [account.record(new PurposeLeftInAccount(purpose))] : []),
        ];
      }),
      ...(cmd.accountId === undefined ? [] : accounts.map((one) => one.record(left))),
      ...buckets.map((one) => one.record(left)),
      ...goals.map((one) => one.record(left)),
    ];
  }),
  reply: (_, events) => {
    const left = recorded(events, "MemberLeft");
    const released = events.find((event) => event._tag === "EarmarkReleased");
    return {
      command: "RemoveMember",
      input: {
        ...sharedThingOf(left),
        memberId: left.memberId,
        ...(released === undefined ? {} : { date: released.date }),
      },
    };
  },
  transitions: {
    OnlyTheOwnerRemovesSomeoneElse: Effect.fn(function* ({ before, command }) {
      const userId = yield* CurrentUser;
      const things = [
        ...(command.accountId === undefined ? [] : before.accounts),
        ...before.buckets,
        ...before.goals,
      ];
      return things.every(
        (one) => command.memberId === userId || ("ownerId" in one && one.ownerId === userId),
      );
    }),
  },
}) {}
