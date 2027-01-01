import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { EntryIndex } from "../Account/EntryIndex.projection.ts";
import { OwnedAccounts, sortedAccounts } from "../Account/OwnedAccounts.view.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { histories } from "../History/History.projection.ts";
import { Session } from "../Session.middleware.ts";
import { OwnedBuckets, sortedBuckets } from "./OwnedBuckets.view.ts";
import { ShownBucket, shownBucket } from "./shownBucket.ts";

export class BucketList extends Domain.Query(
  "BucketList",
  {
    middleware: [Session],
    input: {
      includeClosed: Schema.optionalKey(Schema.Boolean).annotate({
        description: "Whether to list closed buckets too. They are left out by default.",
      }),
    },
    success: Schema.Array(ShownBucket),
    // Writes about buckets are followed by this list, so it also waits until the releases of a
    // closing can be listed and a backup would hold what was written.
    waitsFor: [OwnedBuckets, OwnedAccounts, EntryIndex, ...histories],
  },
  {
    description:
      "The user's own open buckets, each with what it holds per account and currency, in alphabetical order. Closed ones can be included.",
  },
) {}

export const BucketListLive = BucketList.toLayer(
  Effect.gen(function* () {
    const buckets = yield* OwnedBuckets;
    const accounts = yield* OwnedAccounts;
    return Effect.fn(function* ({ includeClosed = false }) {
      const userId = yield* CurrentUser;
      const owned = sortedAccounts(yield* accounts.get(userId).pipe(Effect.orDie));
      return sortedBuckets(yield* buckets.get(userId).pipe(Effect.orDie))
        .filter(({ closed }) => includeClosed || !closed)
        .map((bucket) => shownBucket(bucket, owned));
    });
  }),
);
