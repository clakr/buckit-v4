import { matchingName } from "../Name.ts";
import type { Person } from "../People.ts";
import { ownerOf } from "../Sharing/shownPeople.ts";
import type { UserId } from "../User.id.ts";
import { BucketNotFound } from "./BucketNotFound.rejection.ts";
import type { BucketSummaryState } from "./BucketSummary.view.ts";
import { SeveralBucketsMatch } from "./SeveralBucketsMatch.rejection.ts";

type Summary = typeof BucketSummaryState.Type;

/** The one bucket with this whole name or ID, or why there isn't one. */
export const findBucket = (
  buckets: ReadonlyArray<Summary>,
  bucket: string,
  userId: UserId,
  people: ReadonlyArray<typeof Person.Type>,
): Summary | BucketNotFound | SeveralBucketsMatch => {
  const idAndName = (one: Summary) => ({
    bucketId: one.bucketId,
    name: one.name,
    ...ownerOf(one, userId, people),
  });
  const { matches, similar } = matchingName(buckets, ({ bucketId }) => bucketId, bucket);
  const [match, ...others] = matches;
  if (match === undefined) {
    return new BucketNotFound({ bucket, similar: similar.map(idAndName) });
  }
  return others.length > 0
    ? new SeveralBucketsMatch({ bucket, matches: matches.map(idAndName) })
    : match;
};
