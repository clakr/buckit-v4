import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { OwnedAccounts, sortedAccounts } from "../Account/OwnedAccounts.view.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { Session } from "../Session.middleware.ts";
import { OwnedBuckets, sortedBuckets } from "./OwnedBuckets.view.ts";
import { ShownBucket, shownBucket } from "./shownBucket.ts";

export class BucketList extends Domain.Query(
  "BucketList",
  {
    middleware: [Session],
    success: Schema.Array(ShownBucket),
    waitsFor: [OwnedBuckets, OwnedAccounts],
  },
  {
    description:
      "The user's own buckets, each with what it holds per account and currency, in alphabetical order.",
  },
) {}

export const BucketListLive = BucketList.toLayer(
  Effect.gen(function* () {
    const buckets = yield* OwnedBuckets;
    const accounts = yield* OwnedAccounts;
    return Effect.fn(function* () {
      const userId = yield* CurrentUser;
      const owned = sortedAccounts(yield* accounts.get(userId).pipe(Effect.orDie));
      return sortedBuckets(yield* buckets.get(userId).pipe(Effect.orDie)).map((bucket) =>
        shownBucket(bucket, owned),
      );
    });
  }),
);
