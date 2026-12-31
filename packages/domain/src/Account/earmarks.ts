import * as HashMap from "effect/HashMap";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { BucketId } from "../Bucket/Bucket.id.ts";

/** What each bucket holds in one account. A bucket that holds nothing there is left out. */
export const Earmarks = Schema.HashMap(BucketId, Amount);
type Earmarks = typeof Earmarks.Type;

/** What recording an earmark or a release leaves set aside in the account. */
export const earmarkedFields = {
  heldAfter: Amount.annotate({ description: "What the bucket then holds in this account." }),
  earmarkedAfter: Amount.annotate({ description: "What all buckets then hold in this account." }),
};

export const heldFor = (earmarks: Earmarks, bucketId: BucketId): number =>
  Option.getOrElse(HashMap.get(earmarks, bucketId), () => 0);

export const withHeld = (earmarks: Earmarks, bucketId: BucketId, held: number): Earmarks =>
  held === 0 ? HashMap.remove(earmarks, bucketId) : HashMap.set(earmarks, bucketId, held);
