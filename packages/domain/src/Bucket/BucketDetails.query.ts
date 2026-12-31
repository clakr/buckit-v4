import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { OwnedAccounts, sortedAccounts } from "../Account/OwnedAccounts.view.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { Session } from "../Session.middleware.ts";
import { BucketNameOrId } from "./BucketNameOrId.ts";
import { BucketNotFound } from "./BucketNotFound.rejection.ts";
import { findBucket } from "./findBucket.ts";
import { OwnedBuckets, sortedBuckets } from "./OwnedBuckets.view.ts";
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
  { description: "One of the user's own buckets, with what it holds per account and currency." },
) {}

export const BucketDetailsLive = BucketDetails.toLayer(
  Effect.gen(function* () {
    const buckets = yield* OwnedBuckets;
    const accounts = yield* OwnedAccounts;
    return Effect.fn(function* ({ bucket }) {
      const userId = yield* CurrentUser;
      const found = findBucket(
        sortedBuckets(yield* buckets.get(userId).pipe(Effect.orDie)),
        bucket,
      );
      if ("_tag" in found) return yield* found;
      return shownBucket(found, sortedAccounts(yield* accounts.get(userId).pipe(Effect.orDie)));
    });
  }),
);
