import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { Account } from "../Account/Account.aggregate.ts";
import { EarmarkReleased } from "../Account/EarmarkReleased.event.ts";
import { heldFor } from "../Account/earmarks.ts";
import { isOwnEnough, partsTaken } from "../Account/parts.ts";
import { areSameAccounts, canRelease, whyNotReleased } from "../Account/usedAccounts.ts";
import { todayFor } from "../CalendarDate.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentTimeZone } from "../CurrentTimeZone.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { entryOf } from "../Entry.ts";
import { NameChanged } from "../NameChanged.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { recorded } from "../recorded.ts";
import {
  GoalAbandoned,
  GoalStillHolds,
  GoalAccountsDiffer,
  AbandonGoal,
} from "./AbandonGoal.command.ts";
import { Goal, ownOpenGoal } from "./Goal.aggregate.ts";
import { GoalAbandonedInAccount } from "./GoalAbandonedInAccount.event.ts";
import { GoalNameClaim } from "./GoalNameClaim.aggregate.ts";
import { goalNameClaimId } from "./GoalNameClaim.id.ts";
import { GoalNameFreed } from "./GoalNameFreed.event.ts";

export class GoalAbandoning extends Domain.Decision(AbandonGoal, {
  reads: { goal: Goal, claim: GoalNameClaim, accounts: Account },
  keyOf: (cmd: AbandonGoal) => ({
    goal: cmd.goalId,
    claim: goalNameClaimId(cmd.ownerId, cmd.currentName),
    accounts: cmd.accountIds,
  }),
  decide: Effect.fn(function* ({ goal, claim, accounts }, cmd, { now }) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    if (cmd.ownerId !== userId) return yield* new NotOwner();
    const own = ownOpenGoal(goal.state, goal.id, userId);
    if (own._tag === "GoalNotFound" || own._tag === "NotOwner" || own._tag === "GoalIsAchieved")
      return yield* own;
    // Checked for an abandoned goal too: a repeated request is recognised only when it names the same
    // accounts as the first time, and this refusal is how its sender gets them.
    const used = goal.state._tag === "Uncreated" ? [] : goal.state.accounts;
    if (!areSameAccounts(cmd.accountIds, used)) {
      return yield* new GoalAccountsDiffer({ accountIds: used });
    }
    if (own._tag !== "Open") return yield* own;
    if (claim.state._tag !== "Claimed" || claim.state.goalId !== goal.id) {
      return yield* new NameChanged({ name: own.name });
    }
    const open = accounts.flatMap((account) =>
      account.state._tag === "Open"
        ? [
            {
              account,
              state: account.state,
              held: heldFor(account.state.earmarks, { goalId: goal.id }),
            },
          ]
        : [],
    );
    const holding = open.filter(({ held }) => held !== 0);
    const { date } = cmd;
    if (holding.length > 0) {
      if (date === undefined) {
        return yield* new GoalStillHolds({
          accountIds: holding.map(({ account }) => account.id),
        });
      }
      const openings = holding.map(({ state }) => state.opened);
      const today = todayFor(yield* CurrentTimeZone, now);
      if (!canRelease(date, openings, today))
        return yield* Effect.fail(whyNotReleased(date, openings, today));
    }
    return [
      ...open.flatMap(({ account, state, held }) => [
        ...(held === 0 || date === undefined
          ? []
          : [
              account.record(
                new EarmarkReleased({
                  goalId: goal.id,
                  amount: held,
                  ...(isOwnEnough(state, { goalId: goal.id }, held, userId, held)
                    ? {}
                    : { parts: partsTaken(state, { goalId: goal.id }, held, userId, held) }),
                  heldAfter: 0,
                  earmarkedAfter: state.earmarked - held,
                  ...entryOf({ date }, userId, agentId),
                }),
              ),
            ]),
        account.record(new GoalAbandonedInAccount({ goalId: goal.id })),
      ]),
      goal.record(new GoalAbandoned({ ownerId: cmd.ownerId, userId, agentId })),
      claim.record(new GoalNameFreed({ goalId: goal.id })),
    ];
  }),
  reply: (_, events) => {
    const released = events.find((event) => event._tag === "EarmarkReleased");
    return {
      command: "AbandonGoal",
      input: {
        goalId: recorded(events, "GoalNameFreed").goalId,
        ...(released === undefined ? {} : { date: released.date }),
      },
    };
  },
  transitions: {
    AnAbandonedGoalHoldsNothingInAnyAccount: ({ after, command }) =>
      after.goal._tag === "Abandoned" &&
      after.accounts.every(
        (account) =>
          account._tag !== "Open" || heldFor(account.earmarks, { goalId: command.goalId }) === 0,
      ),
    AnAbandonedGoalFreesItsName: ({ after }) => after.claim._tag === "Free",
    AGoalIsAbandonedOnlyByItsOwner: Effect.fn(function* ({ before }) {
      return before.goal._tag === "Open" && before.goal.ownerId === (yield* CurrentUser);
    }),
  },
}) {}
