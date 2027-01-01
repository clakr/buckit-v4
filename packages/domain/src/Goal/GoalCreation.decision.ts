import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { BlankName } from "../BlankName.rejection.ts";
import { todayFor } from "../CalendarDate.ts";
import { isCurrency } from "../Currency.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentTimeZone } from "../CurrentTimeZone.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { isBlank, isTooLong, longestName } from "../Name.ts";
import { NameTooLong } from "../NameTooLong.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { recorded } from "../recorded.ts";
import { UnknownCurrency } from "../UnknownCurrency.rejection.ts";
import { isUuid } from "../Uuid.ts";
import { CreateGoal, GoalAlreadyExists, GoalCreated, InvalidGoalId } from "./CreateGoal.command.ts";
import { Goal } from "./Goal.aggregate.ts";
import { GoalNameClaim } from "./GoalNameClaim.aggregate.ts";
import { goalNameClaimId } from "./GoalNameClaim.id.ts";
import { GoalNameClaimed } from "./GoalNameClaimed.event.ts";
import { GoalNameTaken } from "./GoalNameTaken.rejection.ts";
import { deadlineRefusal, targetOf } from "./target.ts";

export class GoalCreation extends Domain.Decision(CreateGoal, {
  reads: { goal: Goal, claim: GoalNameClaim },
  keyOf: (cmd) => ({ goal: cmd.goalId, claim: goalNameClaimId(cmd.ownerId, cmd.name) }),
  decide: Effect.fn(function* ({ goal, claim }, cmd, { now }) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    const today = todayFor(yield* CurrentTimeZone, now);
    if (cmd.ownerId !== userId) return yield* new NotOwner();
    if (!isUuid(cmd.goalId)) return yield* new InvalidGoalId({ goalId: cmd.goalId });
    if (goal.state._tag !== "Uncreated") return yield* new GoalAlreadyExists({ goalId: goal.id });
    if (isBlank(cmd.name)) return yield* new BlankName();
    if (isTooLong(cmd.name)) return yield* new NameTooLong({ longest: longestName });
    if (claim.state._tag === "Claimed") {
      return yield* new GoalNameTaken({ goalId: claim.state.goalId });
    }
    const { amount, currency } = cmd.target;
    if (!isCurrency(currency)) return yield* new UnknownCurrency({ currency });
    const aim = targetOf(amount, currency);
    if (aim._tag !== "Target") return yield* aim;
    const refusal = deadlineRefusal(cmd.deadline, today);
    if (refusal !== undefined) return yield* refusal;
    return [
      goal.record(
        new GoalCreated({
          ownerId: cmd.ownerId,
          name: cmd.name,
          target: aim.target,
          deadline: cmd.deadline,
          userId,
          agentId,
        }),
      ),
      claim.record(new GoalNameClaimed({ goalId: goal.id })),
    ];
  }),
  reply: (_, events) => {
    const { ownerId, name, target, deadline } = recorded(events, "GoalCreated");
    const { amount, currency } = target;
    return { command: "CreateGoal", input: { ownerId, name, amount, currency, deadline } };
  },
  transitions: {
    AGoalIsCreatedOnce: ({ before }) => before.goal._tag === "Uncreated",
    AGoalIsCreatedWithItsNameClaimed: ({ after, command }) =>
      after.claim._tag === "Claimed" && after.claim.goalId === command.goalId,
    AGoalIsCreatedForTheUserWhoAsked: Effect.fn(function* ({ after }) {
      return after.goal._tag === "Open" && after.goal.ownerId === (yield* CurrentUser);
    }),
    AGoalIsCreatedWithItsTargetAndDeadline: ({ after, command }) =>
      after.goal._tag === "Open" &&
      after.goal.target.amount === command.target.amount &&
      after.goal.target.amount > 0 &&
      after.goal.target.currency === command.target.currency &&
      after.goal.deadline === command.deadline,
  },
}) {}
