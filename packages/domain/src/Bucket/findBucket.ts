import { matchingName } from "../Name.ts";
import { BucketNotFound } from "./BucketNotFound.rejection.ts";
import type { OwnedBucket } from "./OwnedBuckets.view.ts";
import { SeveralBucketsMatch } from "./SeveralBucketsMatch.rejection.ts";

type Owned = typeof OwnedBucket.Type;

const idAndName = ({ bucketId, name }: Owned) => ({ bucketId, name });

/** The one bucket with this whole name or ID, or why there isn't one. */
export const findBucket = (
  buckets: ReadonlyArray<Owned>,
  bucket: string,
): Owned | BucketNotFound | SeveralBucketsMatch => {
  const { matches, similar } = matchingName(buckets, ({ bucketId }) => bucketId, bucket);
  const [match, ...others] = matches;
  if (match === undefined) {
    return new BucketNotFound({ bucket, similar: similar.map(idAndName) });
  }
  return others.length > 0
    ? new SeveralBucketsMatch({ bucket, matches: matches.map(idAndName) })
    : match;
};
