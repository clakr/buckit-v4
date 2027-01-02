import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { NameChanged } from "../NameChanged.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { NewOwnerHasName } from "../Sharing/NewOwnerHasName.rejection.ts";
import { NotMember } from "../Sharing/NotMember.rejection.ts";
import { OwnershipHandedOver } from "../Sharing/OwnershipHandedOver.event.ts";
import { UserId } from "../User.id.ts";
import { UserEmail } from "../UserEmail.middleware.ts";
import { GoalId } from "./Goal.id.ts";
import { GoalIsAbandoned } from "./GoalIsAbandoned.rejection.ts";
import { GoalIsAchieved } from "./GoalIsAchieved.rejection.ts";
import { GoalNameClaimed } from "./GoalNameClaimed.event.ts";
import { GoalNameFreed } from "./GoalNameFreed.event.ts";
import { GoalNotFound } from "./GoalNotFound.rejection.ts";

export class HandOverGoal extends Domain.Command(
  "HandOverGoal",
  {
    middleware: [Session, UserEmail],
    input: {
      goalId: GoalId,
      ownerId: UserId,
      currentName: Schema.String,
      newOwnerId: UserId.annotate({
        description: "The user ID of the member who becomes its owner.",
      }),
    },
    events: [OwnershipHandedOver, GoalNameFreed, GoalNameClaimed],
    rejects: [
      NotOwner,
      GoalNotFound,
      GoalIsAchieved,
      GoalIsAbandoned,
      NotMember,
      NameChanged,
      NewOwnerHasName,
    ],
    reply: recordedReply,
  },
  {
    description:
      "Make a member the owner of one of the user's own, shared goals. It happens at once, and the user stays a member, who can then leave. Only the new owner can hand it back.",
  },
) {}
