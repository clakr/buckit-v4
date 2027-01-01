import { Story } from "@alchemy.run/domain/Story";
import { it } from "@effect/vitest";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { BlankName } from "../src/BlankName.rejection.ts";
import { BucketId } from "../src/Bucket/Bucket.id.ts";
import { BucketDetails } from "../src/Bucket/BucketDetails.query.ts";
import { BucketList } from "../src/Bucket/BucketList.query.ts";
import { BucketNameClaimed } from "../src/Bucket/BucketNameClaimed.event.ts";
import { BucketNameTaken } from "../src/Bucket/BucketNameTaken.rejection.ts";
import { BucketNotFound } from "../src/Bucket/BucketNotFound.rejection.ts";
import {
  BucketAlreadyExists,
  BucketCreated,
  CreateBucket,
  InvalidBucketId,
} from "../src/Bucket/CreateBucket.command.ts";
import { SeveralBucketsMatch } from "../src/Bucket/SeveralBucketsMatch.rejection.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { NameTooLong } from "../src/NameTooLong.rejection.ts";
import { NotOwner } from "../src/NotOwner.rejection.ts";
import {
  ana,
  as,
  ben,
  bucketNameOf,
  created,
  given,
  givenBucket,
  handlers,
  opened,
  savings,
  throughAgent,
  noTimeZone,
  tithes,
  trip,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const request = { bucketId: tithes.id, ownerId: ana, name: "Tithes" };
const listed = {
  bucketId: tithes.id,
  ownerId: ana,
  name: "Tithes",
  closed: false,
  totals: [],
  earmarks: [],
};

it.effect("a user creates a bucket and sees it listed, holding nothing", () =>
  story(
    as(ana),
    throughAgent,
    noTimeZone,
    Story.when(new CreateBucket(request)),
    Story.then(tithes, new BucketCreated(created)),
    Story.then(bucketNameOf(ana, "Tithes"), new BucketNameClaimed({ bucketId: tithes.id })),
    Story.query(BucketList, {}, [listed]),
  ),
);

it.effect("buckets are listed in alphabetical order", () =>
  story(
    ...givenBucket(trip, new BucketCreated({ ...created, name: "trip to Japan" })),
    ...givenBucket(tithes, new BucketCreated(created)),
    as(ana),
    Story.query(BucketList, {}, [listed, { ...listed, bucketId: trip.id, name: "trip to Japan" }]),
  ),
);

it.effect("a bucket is read by its ID or its whole name, ignoring case and spacing", () =>
  story(
    ...givenBucket(tithes, new BucketCreated(created)),
    as(ana),
    Story.query(BucketDetails, { bucket: tithes.id }, listed),
    Story.query(BucketDetails, { bucket: "  TITHES " }, listed),
    Story.query(BucketDetails, { bucket: "tith" }),
    Story.rejected(
      new BucketNotFound({ bucket: "tith", similar: [{ bucketId: tithes.id, name: "Tithes" }] }),
    ),
  ),
);

it.effect("a request that matches several buckets is refused with the matches listed", () =>
  story(
    ...givenBucket(tithes, new BucketCreated(created)),
    ...givenBucket(trip, new BucketCreated({ ...created, name: tithes.id })),
    as(ana),
    Story.query(BucketDetails, { bucket: tithes.id }),
    Story.rejected(
      new SeveralBucketsMatch({
        bucket: tithes.id,
        matches: [
          { bucketId: trip.id, name: tithes.id },
          { bucketId: tithes.id, name: "Tithes" },
        ],
      }),
    ),
  ),
);

it.effect("two open buckets of one owner can't share a name, ignoring case and spacing", () =>
  story(
    ...givenBucket(tithes, new BucketCreated(created)),
    as(ana),
    throughAgent,
    noTimeZone,
    Story.when(new CreateBucket({ ...request, bucketId: trip.id, name: " tithes " })),
    Story.rejected(new BucketNameTaken({ bucketId: tithes.id })),
    Story.then(trip),
  ),
);

it.effect("another owner's bucket, or an account, can have the same name", () =>
  story(
    ...givenBucket(tithes, new BucketCreated({ ...created, ownerId: ben, userId: ben })),
    ...given(savings, new AccountOpened({ ...opened, name: "Tithes" })),
    as(ana),
    throughAgent,
    noTimeZone,
    Story.when(new CreateBucket({ ...request, bucketId: trip.id })),
    Story.then(trip, new BucketCreated(created)),
    Story.then(bucketNameOf(ana, "Tithes"), new BucketNameClaimed({ bucketId: trip.id })),
  ),
);

it.effect("a user never sees someone else's bucket", () =>
  story(
    ...givenBucket(tithes, new BucketCreated(created)),
    as(ben),
    Story.query(BucketList, {}, []),
    Story.query(BucketDetails, { bucket: tithes.id }),
    Story.rejected(new BucketNotFound({ bucket: tithes.id, similar: [] })),
  ),
);

it.effect("a bucket's ID can't be used for a second bucket", () =>
  story(
    ...givenBucket(tithes, new BucketCreated(created)),
    as(ana),
    throughAgent,
    noTimeZone,
    Story.when(new CreateBucket({ ...request, name: "Trip" })),
    Story.rejected(new BucketAlreadyExists({ bucketId: tithes.id })),
    Story.then(tithes),
  ),
);

it.effect("a user can only create their own buckets", () =>
  story(
    as(ben),
    throughAgent,
    noTimeZone,
    Story.when(new CreateBucket(request)),
    Story.rejected(new NotOwner()),
    Story.then(tithes),
  ),
);

it.effect("a bucket's ID must be a UUID", () =>
  story(
    as(ana),
    throughAgent,
    noTimeZone,
    Story.when(new CreateBucket({ ...request, bucketId: BucketId.make("tithes") })),
    Story.rejected(new InvalidBucketId({ bucketId: BucketId.make("tithes") })),
  ),
);

it.effect("a bucket needs a name of at most 100 characters", () =>
  story(
    as(ana),
    throughAgent,
    noTimeZone,
    Story.when(new CreateBucket({ ...request, name: "  " })),
    Story.rejected(new BlankName()),
    Story.when(new CreateBucket({ ...request, name: "a".repeat(101) })),
    Story.rejected(new NameTooLong({ longest: 100 })),
    Story.then(tithes),
    Story.when(new CreateBucket({ ...request, name: "a".repeat(100) })),
    Story.then(tithes, new BucketCreated({ ...created, name: "a".repeat(100) })),
    Story.then(bucketNameOf(ana, "a".repeat(100)), new BucketNameClaimed({ bucketId: tithes.id })),
  ),
);

it.effect("a request ID sent again records nothing new, and answers with what was created", () =>
  story(
    as(ana),
    throughAgent,
    noTimeZone,
    Story.when(new CreateBucket(request), { commandId: "request-1" }),
    Story.then(tithes, new BucketCreated(created)),
    Story.then(bucketNameOf(ana, "Tithes"), new BucketNameClaimed({ bucketId: tithes.id })),
    Story.when(new CreateBucket({ ...request, name: "Trip" }), { commandId: "request-1" }),
    Story.replied({ command: "CreateBucket", input: { ownerId: ana, name: "Tithes" } }),
    Story.then(tithes),
  ),
);
