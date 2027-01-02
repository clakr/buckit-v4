import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentEmail } from "../CurrentEmail.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { NameChanged } from "../NameChanged.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { recorded } from "../recorded.ts";
import { isOn } from "../Sharing/members.ts";
import { NewOwnerHasName } from "../Sharing/NewOwnerHasName.rejection.ts";
import { NotMember } from "../Sharing/NotMember.rejection.ts";
import { OwnershipHandedOver } from "../Sharing/OwnershipHandedOver.event.ts";
import { Bucket, ownBucket } from "./Bucket.aggregate.ts";
import { BucketNameClaim } from "./BucketNameClaim.aggregate.ts";
import { bucketNameClaimId } from "./BucketNameClaim.id.ts";
import { BucketNameClaimed } from "./BucketNameClaimed.event.ts";
import { BucketNameFreed } from "./BucketNameFreed.event.ts";
import { HandOverBucket } from "./HandOverBucket.command.ts";

export class BucketHandingOver extends Domain.Decision(HandOverBucket, {
  reads: { bucket: Bucket, claim: BucketNameClaim, newClaim: BucketNameClaim },
  keyOf: (cmd) => ({
    bucket: cmd.bucketId,
    claim: bucketNameClaimId(cmd.ownerId, cmd.currentName),
    newClaim: bucketNameClaimId(cmd.newOwnerId, cmd.currentName),
  }),
  decide: Effect.fn(function* ({ bucket, claim, newClaim }, cmd) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    if (cmd.ownerId !== userId) return yield* new NotOwner();
    const own = ownBucket(bucket.state, bucket.id, userId);
    if (own._tag !== "Open") return yield* own;
    const { newOwnerId } = cmd;
    // The owner is never among the members, so they can't hand it over to themselves.
    if (newOwnerId === userId || !isOn(own, newOwnerId)) {
      return yield* new NotMember({ memberId: newOwnerId });
    }
    if (claim.state._tag !== "Claimed" || claim.state.bucketId !== bucket.id) {
      return yield* new NameChanged({ name: own.name });
    }
    if (newClaim.state._tag === "Claimed") return yield* new NewOwnerHasName();
    return [
      bucket.record(
        new OwnershipHandedOver({
          bucketId: bucket.id,
          ownerId: newOwnerId,
          formerOwner: { userId, email: yield* CurrentEmail },
          userId,
          agentId,
        }),
      ),
      claim.record(new BucketNameFreed({ bucketId: bucket.id })),
      newClaim.record(new BucketNameClaimed({ bucketId: bucket.id })),
    ];
  }),
  reply: (_, events) => {
    const { ownerId } = recorded(events, "OwnershipHandedOver");
    return { command: "HandOverBucket", input: { newOwnerId: ownerId } };
  },
  transitions: {
    OnlyTheOwnerHandsOver: Effect.fn(function* ({ before }) {
      return before.bucket._tag === "Open" && before.bucket.ownerId === (yield* CurrentUser);
    }),
    TheNewOwnerHasItsNameClaimed: ({ after, command }) =>
      after.bucket._tag === "Open" &&
      after.bucket.ownerId === command.newOwnerId &&
      after.claim._tag === "Free" &&
      after.newClaim._tag === "Claimed" &&
      after.newClaim.bucketId === command.bucketId,
  },
}) {}
