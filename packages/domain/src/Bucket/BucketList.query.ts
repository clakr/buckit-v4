import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { EntryIndex } from "../Account/EntryIndex.projection.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { histories } from "../History/History.projection.ts";
import { Session } from "../Session.middleware.ts";
import { reader, usableViews } from "../Sharing/reader.ts";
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
    waitsFor: [...usableViews, EntryIndex, ...histories],
  },
  {
    description:
      "The open buckets that the user owns or is a member of, each with what it holds per account and currency, in alphabetical order. Closed ones can be included.",
  },
) {}

export const BucketListLive = BucketList.toLayer(
  Effect.gen(function* () {
    const { everythingOf } = yield* reader;
    return Effect.fn(function* ({ includeClosed = false }) {
      const userId = yield* CurrentUser;
      const usable = yield* everythingOf(userId);
      return usable.buckets
        .filter(({ closed }) => includeClosed || !closed)
        .map((bucket) => shownBucket(bucket, usable, userId));
    });
  }),
);
