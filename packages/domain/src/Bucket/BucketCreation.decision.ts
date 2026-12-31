import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { BlankName } from "../BlankName.rejection.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { isBlank, isTooLong, longestName } from "../Name.ts";
import { NameTooLong } from "../NameTooLong.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { recorded } from "../recorded.ts";
import { isUuid } from "../Uuid.ts";
import { Bucket } from "./Bucket.aggregate.ts";
import { BucketNameClaim } from "./BucketNameClaim.aggregate.ts";
import { bucketNameClaimId } from "./BucketNameClaim.id.ts";
import { BucketNameClaimed } from "./BucketNameClaimed.event.ts";
import { BucketNameTaken } from "./BucketNameTaken.rejection.ts";
import {
  BucketAlreadyExists,
  BucketCreated,
  CreateBucket,
  InvalidBucketId,
} from "./CreateBucket.command.ts";

export class BucketCreation extends Domain.Decision(CreateBucket, {
  reads: { bucket: Bucket, claim: BucketNameClaim },
  keyOf: (cmd) => ({
    bucket: cmd.bucketId,
    claim: bucketNameClaimId(cmd.ownerId, cmd.name),
  }),
  decide: Effect.fn(function* ({ bucket, claim }, cmd) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    if (cmd.ownerId !== userId) return yield* new NotOwner();
    if (!isUuid(cmd.bucketId)) return yield* new InvalidBucketId({ bucketId: cmd.bucketId });
    if (bucket.state._tag !== "Uncreated") {
      return yield* new BucketAlreadyExists({ bucketId: bucket.id });
    }
    if (isBlank(cmd.name)) return yield* new BlankName();
    if (isTooLong(cmd.name)) return yield* new NameTooLong({ longest: longestName });
    if (claim.state._tag === "Claimed") {
      return yield* new BucketNameTaken({ bucketId: claim.state.bucketId });
    }
    return [
      bucket.record(new BucketCreated({ ownerId: cmd.ownerId, name: cmd.name, userId, agentId })),
      claim.record(new BucketNameClaimed({ bucketId: bucket.id })),
    ];
  }),
  reply: (_, events) => {
    const { ownerId, name } = recorded(events, "BucketCreated");
    return { command: "CreateBucket", input: { ownerId, name } };
  },
  transitions: {
    ABucketIsCreatedOnce: ({ before }) => before.bucket._tag === "Uncreated",
    ABucketIsCreatedWithItsNameClaimed: ({ after, command }) =>
      after.claim._tag === "Claimed" && after.claim.bucketId === command.bucketId,
    ABucketIsCreatedForTheUserWhoAsked: Effect.fn(function* ({ after }) {
      return after.bucket._tag === "Open" && after.bucket.ownerId === (yield* CurrentUser);
    }),
  },
}) {}
