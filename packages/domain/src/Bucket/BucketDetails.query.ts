import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { CurrentUser } from "../CurrentUser.context.ts";
import { Session } from "../Session.middleware.ts";
import { reader } from "../Sharing/reader.ts";
import { BucketNameOrId } from "./BucketNameOrId.ts";
import { BucketNotFound } from "./BucketNotFound.rejection.ts";
import { findBucket } from "./findBucket.ts";
import { SeveralBucketsMatch } from "./SeveralBucketsMatch.rejection.ts";
import { ShownBucket, shownBucket } from "./shownBucket.ts";

export class BucketDetails extends Domain.Query(
  "BucketDetails",
  {
    middleware: [Session],
    input: { bucket: BucketNameOrId },
    success: ShownBucket,
    rejects: [BucketNotFound, SeveralBucketsMatch],
  },
  {
    description:
      "One of the buckets that the user owns or is a member of, with what it holds per account and currency.",
  },
) {}

export const BucketDetailsLive = BucketDetails.toLayer(
  Effect.gen(function* () {
    const { everythingOf } = yield* reader;
    return Effect.fn(function* ({ bucket }) {
      const userId = yield* CurrentUser;
      const usable = yield* everythingOf(userId);
      const found = findBucket(usable.buckets, bucket, userId, usable.people);
      if ("_tag" in found) return yield* found;
      return shownBucket(found, usable, userId);
    });
  }),
);
