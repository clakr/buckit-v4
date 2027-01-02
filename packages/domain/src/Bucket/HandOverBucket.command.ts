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
import { BucketId } from "./Bucket.id.ts";
import { BucketIsClosed } from "./BucketIsClosed.rejection.ts";
import { BucketNameClaimed } from "./BucketNameClaimed.event.ts";
import { BucketNameFreed } from "./BucketNameFreed.event.ts";
import { BucketNotFound } from "./BucketNotFound.rejection.ts";

export class HandOverBucket extends Domain.Command(
  "HandOverBucket",
  {
    middleware: [Session, UserEmail],
    input: {
      bucketId: BucketId,
      ownerId: UserId,
      currentName: Schema.String,
      newOwnerId: UserId.annotate({
        description: "The user ID of the member who becomes its owner.",
      }),
    },
    events: [OwnershipHandedOver, BucketNameFreed, BucketNameClaimed],
    rejects: [NotOwner, BucketNotFound, BucketIsClosed, NotMember, NameChanged, NewOwnerHasName],
    reply: recordedReply,
  },
  {
    description:
      "Make a member the owner of one of the user's own, shared buckets. It happens at once, and the user stays a member, who can then leave. Only the new owner can hand it back.",
  },
) {}
