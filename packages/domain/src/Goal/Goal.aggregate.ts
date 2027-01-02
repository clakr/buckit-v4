import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { UsedIn, withAccount } from "../Account/usedAccounts.ts";
import { CalendarDate, todayFor } from "../CalendarDate.ts";
import { isCurrency } from "../Currency.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentTimeZone } from "../CurrentTimeZone.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import {
  isOn,
  membersField,
  notShared,
  sharingFields,
  withInvitationEnded,
  withInvited,
  withJoined,
  withLeft,
  withNewOwner,
} from "../Sharing/members.ts";
import { sharingEvents } from "../Sharing/sharingEvents.ts";
import { UnknownCurrency } from "../UnknownCurrency.rejection.ts";
import { UserId } from "../User.id.ts";
import { GoalAbandoned } from "./AbandonGoal.command.ts";
import { GoalAchieved } from "./AchieveGoal.command.ts";
import { ChangeGoal, GoalChanged } from "./ChangeGoal.command.ts";
import { GoalCreated } from "./CreateGoal.command.ts";
import { GoalId } from "./Goal.id.ts";
import { GoalIsAbandoned } from "./GoalIsAbandoned.rejection.ts";
import { GoalIsAchieved } from "./GoalIsAchieved.rejection.ts";
import { GoalNotFound } from "./GoalNotFound.rejection.ts";
import { GoalUsedInAccount } from "./GoalUsedInAccount.event.ts";
import { GoalRenamed } from "./RenameGoal.command.ts";
import { deadlineRefusal, isSameTarget, Target, targetOf } from "./target.ts";

const GoalState = Schema.Union([
  Schema.TaggedStruct("Uncreated", {}),
  Schema.TaggedStruct("Open", {
    ownerId: UserId,
    ...sharingFields,
    name: Schema.String,
    target: Target,
    deadline: CalendarDate,
    accounts: UsedIn,
  }),
  Schema.TaggedStruct("Achieved", { ownerId: UserId, ...sharingFields, accounts: UsedIn }),
  Schema.TaggedStruct("Abandoned", { ownerId: UserId, ...membersField, accounts: UsedIn }),
]);

/** The goal that the user is on and that can hold money, open or achieved, or why they have none here. */
export const usableGoal = (goal: typeof GoalState.Type, goalId: GoalId, userId: UserId) => {
  if (goal._tag === "Uncreated" || !isOn(goal, userId)) {
    return new GoalNotFound({ goal: goalId, similar: [] });
  }
  return goal._tag === "Abandoned" ? new GoalIsAbandoned({ goalId }) : goal;
};

/** The open goal that the user is on, as its owner or a member, or why they have none here. */
export const usableOpenGoal = (goal: typeof GoalState.Type, goalId: GoalId, userId: UserId) => {
  const shared = usableGoal(goal, goalId, userId);
  return shared._tag === "Achieved" ? new GoalIsAchieved({ goalId }) : shared;
};

/** The user's own goal that can hold money, open or achieved, or why they have none here. */
export const ownGoal = (goal: typeof GoalState.Type, goalId: GoalId, userId: UserId) => {
  const shared = usableGoal(goal, goalId, userId);
  if (goal._tag === "Uncreated" || shared._tag === "GoalNotFound") return shared;
  return goal.ownerId === userId ? shared : new NotOwner();
};

/** The user's own open goal, or why they have none here. */
export const ownOpenGoal = (goal: typeof GoalState.Type, goalId: GoalId, userId: UserId) => {
  const own = ownGoal(goal, goalId, userId);
  return own._tag === "Achieved" ? new GoalIsAchieved({ goalId }) : own;
};

/** Only its accounts know what a goal holds, because each one guards its own earmarks. */
export class Goal extends Domain.Aggregate("Goal", {
  id: GoalId,
  state: GoalState,
  initial: { _tag: "Uncreated" },
  commands: [ChangeGoal],
  events: [
    GoalCreated,
    GoalRenamed,
    GoalUsedInAccount,
    GoalAchieved,
    GoalAbandoned,
    ...sharingEvents,
  ],
  keyOf: (cmd) => cmd.goalId,
  decide: {
    ChangeGoal: Effect.fn(function* (state, cmd, { now }) {
      const userId = yield* CurrentUser;
      const agentId = yield* CurrentAgent;
      const today = todayFor(yield* CurrentTimeZone, now);
      const goal = ownOpenGoal(state, cmd.goalId, userId);
      if (goal._tag !== "Open") return yield* goal;
      let target = goal.target;
      if (cmd.target !== undefined) {
        const { amount, currency } = cmd.target;
        if (!isCurrency(currency)) return yield* new UnknownCurrency({ currency });
        const aim = targetOf(amount, currency);
        if (aim._tag !== "Target") return yield* aim;
        target = aim.target;
      }
      const deadline = cmd.deadline ?? goal.deadline;
      if (deadline !== goal.deadline) {
        const refusal = deadlineRefusal(deadline, today);
        if (refusal !== undefined) return yield* refusal;
      }
      if (deadline === goal.deadline && isSameTarget(target, goal.target)) return [];
      return [new GoalChanged({ ownerId: goal.ownerId, target, deadline, userId, agentId })];
    }),
  },
  evolve: {
    GoalCreated: (_, e) => ({
      _tag: "Open" as const,
      ownerId: e.ownerId,
      name: e.name,
      target: e.target,
      deadline: e.deadline,
      accounts: [],
      ...notShared,
    }),
    GoalRenamed: (s, e) => (s._tag === "Open" ? { ...s, name: e.name } : s),
    GoalChanged: (s, e) =>
      s._tag === "Open" ? { ...s, target: e.target, deadline: e.deadline } : s,
    GoalUsedInAccount: (s, e) =>
      s._tag === "Open" || s._tag === "Achieved"
        ? { ...s, accounts: withAccount(s.accounts, e.accountId) }
        : s,
    GoalAchieved: (s) =>
      s._tag === "Open"
        ? {
            _tag: "Achieved" as const,
            ownerId: s.ownerId,
            members: s.members,
            invited: s.invited,
            accounts: s.accounts,
          }
        : s,
    GoalAbandoned: (s) =>
      s._tag === "Open"
        ? {
            _tag: "Abandoned" as const,
            ownerId: s.ownerId,
            members: s.members,
            accounts: s.accounts,
          }
        : s,
    MemberInvited: (s, e) => (s._tag === "Open" || s._tag === "Achieved" ? withInvited(s, e) : s),
    InvitationCancelled: (s, e) =>
      s._tag === "Open" || s._tag === "Achieved" ? withInvitationEnded(s, e) : s,
    InvitationDeclined: (s, e) =>
      s._tag === "Open" || s._tag === "Achieved" ? withInvitationEnded(s, e) : s,
    MemberJoined: (s, e) => (s._tag === "Open" || s._tag === "Achieved" ? withJoined(s, e) : s),
    MemberLeft: (s, e) => (s._tag === "Open" || s._tag === "Achieved" ? withLeft(s, e) : s),
    OwnershipHandedOver: (s, e) =>
      s._tag === "Open" || s._tag === "Achieved" ? withNewOwner(s, e) : s,
  },
  transitions: {
    AnAchievedGoalStaysAchieved: ({ before, after }) =>
      before._tag !== "Achieved" || after._tag === "Achieved",
    AnAbandonedGoalStaysAbandoned: ({ before, after }) =>
      before._tag !== "Abandoned" || after._tag === "Abandoned",
    AGoalIsChangedAsAskedAndOnlyByItsOwner: Effect.fn(function* ({ before, after, command }) {
      if (command._tag !== "ChangeGoal") return true;
      const userId = yield* CurrentUser;
      if (before._tag !== "Open" || after._tag !== "Open") return false;
      return (
        before.ownerId === userId &&
        after.ownerId === before.ownerId &&
        after.name === before.name &&
        after.deadline === (command.deadline ?? before.deadline) &&
        after.target.amount === (command.target?.amount ?? before.target.amount) &&
        after.target.currency === (command.target?.currency ?? before.target.currency)
      );
    }),
  },
}) {}
