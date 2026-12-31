import { Story } from "@alchemy.run/domain/Story";
import { it } from "@effect/vitest";
import { AccountDetails } from "../src/Account/AccountDetails.query.ts";
import { AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { BlankName } from "../src/BlankName.rejection.ts";
import { BucketDetails } from "../src/Bucket/BucketDetails.query.ts";
import { BucketNameClaimed } from "../src/Bucket/BucketNameClaimed.event.ts";
import { BucketNameFreed } from "../src/Bucket/BucketNameFreed.event.ts";
import { BucketNameTaken } from "../src/Bucket/BucketNameTaken.rejection.ts";
import { BucketNotFound } from "../src/Bucket/BucketNotFound.rejection.ts";
import { BucketCreated, CreateBucket } from "../src/Bucket/CreateBucket.command.ts";
import { BucketRenamed, RenameBucket } from "../src/Bucket/RenameBucket.command.ts";
import { Buckit } from "../src/Buckit.model.ts";
import { NameChanged } from "../src/NameChanged.rejection.ts";
import { NameTooLong } from "../src/NameTooLong.rejection.ts";
import { NotOwner } from "../src/NotOwner.rejection.ts";
import {
  agent,
  ana,
  as,
  ben,
  bucketNameOf,
  created,
  given,
  givenBucket,
  givenTithesInSavings,
  handlers,
  opened,
  savings,
  throughAgent,
  tithes,
  trip,
} from "./fixtures.ts";

const story = Story.make(Buckit, { layer: handlers });

const request = { bucketId: tithes.id, ownerId: ana, currentName: "Tithes", name: "Giving" };
const by = { ownerId: ana, userId: ana, agentId: agent };
const renamed = new BucketRenamed({ name: "Giving", ...by });
const freed = new BucketNameFreed({ bucketId: tithes.id });
const claimed = new BucketNameClaimed({ bucketId: tithes.id });
const givenTithes = givenBucket(tithes, new BucketCreated(created));
const anaAsks = [as(ana), throughAgent] as const;

it.effect("a bucket gets another name, also where accounts hold money for it", () =>
  story(
    ...given(savings, new AccountOpened(opened)),
    ...givenTithesInSavings,
    ...anaAsks,
    Story.when(new RenameBucket(request)),
    Story.then(tithes, renamed),
    Story.then(bucketNameOf(ana, "Tithes"), freed),
    Story.then(bucketNameOf(ana, "Giving"), claimed),
    Story.query(
      BucketDetails,
      { bucket: "giving" },
      { name: "Giving", totals: [{ currency: opened.currency, decimals: 2, amount: 140_000 }] },
    ),
    Story.query(
      AccountDetails,
      { account: savings.id },
      { earmarks: [{ bucketId: tithes.id, name: "Giving", amount: 140_000 }] },
    ),
    Story.query(BucketDetails, { bucket: "Tithes" }),
    Story.rejected(new BucketNotFound({ bucket: "Tithes", similar: [] })),
  ),
);

it.effect("the name a bucket had can be used for another one", () =>
  story(
    ...givenTithes,
    ...anaAsks,
    Story.when(new RenameBucket(request)),
    Story.then(tithes, renamed),
    Story.then(bucketNameOf(ana, "Tithes"), freed),
    Story.then(bucketNameOf(ana, "Giving"), claimed),
    Story.when(new CreateBucket({ bucketId: trip.id, ownerId: ana, name: "tithes" })),
    Story.then(trip, new BucketCreated({ ...created, name: "tithes" })),
    Story.then(bucketNameOf(ana, "Tithes"), new BucketNameClaimed({ bucketId: trip.id })),
  ),
);

it.effect("a bucket can't take the name of another open one, ignoring case and spacing", () =>
  story(
    ...givenTithes,
    ...givenBucket(trip, new BucketCreated({ ...created, name: "Trip" })),
    ...anaAsks,
    Story.when(new RenameBucket({ ...request, name: " TRIP " })),
    Story.rejected(new BucketNameTaken({ bucketId: trip.id })),
    Story.then(tithes),
  ),
);

it.effect("a bucket's own name can change in case or spacing only", () =>
  story(
    ...givenTithes,
    ...anaAsks,
    Story.when(new RenameBucket({ ...request, name: "TITHES" })),
    Story.then(tithes, new BucketRenamed({ name: "TITHES", ...by })),
    Story.then(bucketNameOf(ana, "Tithes")),
  ),
);

it.effect("a bucket's new name follows the same rules as its first", () =>
  story(
    ...givenTithes,
    ...anaAsks,
    Story.when(new RenameBucket({ ...request, name: " " })),
    Story.rejected(new BlankName()),
    Story.when(new RenameBucket({ ...request, name: "a".repeat(101) })),
    Story.rejected(new NameTooLong({ longest: 100 })),
    Story.then(tithes),
  ),
);

it.effect(
  "a rename that names a bucket by a name it no longer has is refused with its name now",
  () =>
    story(
      ...givenTithes,
      ...givenBucket(trip, new BucketCreated({ ...created, name: "Trip" })),
      ...anaAsks,
      ...["Holiday", "Trip"].flatMap((currentName) => [
        Story.when(new RenameBucket({ ...request, currentName })),
        Story.rejected(new NameChanged({ name: "Tithes" })),
      ]),
      Story.then(tithes),
    ),
);

it.effect("renaming someone else's bucket is refused as if it did not exist", () =>
  story(
    ...givenTithes,
    as(ben),
    throughAgent,
    Story.when(new RenameBucket({ ...request, ownerId: ben })),
    Story.rejected(new BucketNotFound({ bucket: tithes.id, similar: [] })),
    Story.when(new RenameBucket(request)),
    Story.rejected(new NotOwner()),
    Story.then(tithes),
  ),
);

it.effect("a rename sent again records nothing new, and answers with the name it gave", () =>
  story(
    ...givenTithes,
    ...anaAsks,
    Story.when(new RenameBucket(request), { commandId: "request-1" }),
    Story.then(tithes, renamed),
    Story.then(bucketNameOf(ana, "Tithes"), freed),
    Story.then(bucketNameOf(ana, "Giving"), claimed),
    Story.when(new RenameBucket({ ...request, name: "Other" }), { commandId: "request-1" }),
    Story.replied({ command: "RenameBucket", input: { name: "Giving" } }),
    Story.then(tithes),
  ),
);
