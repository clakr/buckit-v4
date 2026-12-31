import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { BlankName } from "../BlankName.rejection.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { isBlank, isTooLong, longestName } from "../Name.ts";
import { NameChanged } from "../NameChanged.rejection.ts";
import { NameTooLong } from "../NameTooLong.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { recorded } from "../recorded.ts";
import { Bucket, ownBucket } from "./Bucket.aggregate.ts";
import { BucketNameClaim } from "./BucketNameClaim.aggregate.ts";
import { bucketNameClaimId } from "./BucketNameClaim.id.ts";
import { BucketNameClaimed } from "./BucketNameClaimed.event.ts";
import { BucketNameFreed } from "./BucketNameFreed.event.ts";
import { BucketNameTaken } from "./BucketNameTaken.rejection.ts";
import { BucketRenamed, RenameBucket } from "./RenameBucket.command.ts";

export class BucketRenaming extends Domain.Decision(RenameBucket, {
  reads: { bucket: Bucket, currentClaim: BucketNameClaim, newClaim: BucketNameClaim },
  keyOf: (cmd) => ({
    bucket: cmd.bucketId,
    currentClaim: bucketNameClaimId(cmd.ownerId, cmd.currentName),
    newClaim: bucketNameClaimId(cmd.ownerId, cmd.name),
  }),
  decide: Effect.fn(function* ({ bucket, currentClaim, newClaim }, cmd) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    if (cmd.ownerId !== userId) return yield* new NotOwner();
    const own = ownBucket(bucket.state, bucket.id, userId);
    if (own._tag !== "Open") return yield* own;
    if (isBlank(cmd.name)) return yield* new BlankName();
    if (isTooLong(cmd.name)) return yield* new NameTooLong({ longest: longestName });
    if (currentClaim.state._tag !== "Claimed" || currentClaim.state.bucketId !== bucket.id) {
      return yield* new NameChanged({ name: own.name });
    }
    const renamed = bucket.record(
      new BucketRenamed({ ownerId: cmd.ownerId, name: cmd.name, userId, agentId }),
    );
    if (newClaim.id === currentClaim.id) return [renamed];
    if (newClaim.state._tag === "Claimed") {
      return yield* new BucketNameTaken({ bucketId: newClaim.state.bucketId });
    }
    return [
      renamed,
      currentClaim.record(new BucketNameFreed({ bucketId: bucket.id })),
      newClaim.record(new BucketNameClaimed({ bucketId: bucket.id })),
    ];
  }),
  reply: (_, events) => {
    const { name } = recorded(events, "BucketRenamed");
    return { command: "RenameBucket", input: { name } };
  },
  transitions: {
    ARenamedBucketHasItsNameClaimed: ({ after, command }) =>
      after.bucket._tag === "Open" &&
      after.bucket.name === command.name &&
      after.newClaim._tag === "Claimed" &&
      after.newClaim.bucketId === command.bucketId,
  },
}) {}
