import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { UsedIn, withAccount } from "../Account/usedAccounts.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import {
  isOn,
  membersField,
  notShared,
  sharingFields,
  withInvitationEnded,
  withInvited,
  withJoined,
  withLeft,
  withNewOwner,
} from "../Sharing/members.ts";
import { sharingEvents } from "../Sharing/sharingEvents.ts";
import { UserId } from "../User.id.ts";
import { BucketId } from "./Bucket.id.ts";
import { BucketIsClosed } from "./BucketIsClosed.rejection.ts";
import { BucketNotFound } from "./BucketNotFound.rejection.ts";
import { BucketUsedInAccount } from "./BucketUsedInAccount.event.ts";
import { BucketClosed } from "./CloseBucket.command.ts";
import { BucketCreated } from "./CreateBucket.command.ts";
import { BucketRenamed } from "./RenameBucket.command.ts";

const BucketState = Schema.Union([
  Schema.TaggedStruct("Uncreated", {}),
  Schema.TaggedStruct("Open", {
    ownerId: UserId,
    ...sharingFields,
    name: Schema.String,
    accounts: UsedIn,
  }),
  Schema.TaggedStruct("Closed", { ownerId: UserId, ...membersField, accounts: UsedIn }),
]);

/** The open bucket that the user is on, as its owner or a member, or why they have none here. */
export const usableBucket = (
  bucket: typeof BucketState.Type,
  bucketId: BucketId,
  userId: UserId,
) => {
  if (bucket._tag === "Uncreated" || !isOn(bucket, userId)) {
    return new BucketNotFound({ bucket: bucketId, similar: [] });
  }
  return bucket._tag === "Closed" ? new BucketIsClosed({ bucketId }) : bucket;
};

/** The user's own open bucket, or why they have none here. */
export const ownBucket = (bucket: typeof BucketState.Type, bucketId: BucketId, userId: UserId) => {
  const shared = usableBucket(bucket, bucketId, userId);
  if (bucket._tag === "Uncreated" || shared._tag === "BucketNotFound") return shared;
  return bucket.ownerId === userId ? shared : new NotOwner();
};

/** Only its accounts know what a bucket holds, because each one guards its own earmarks. */
export class Bucket extends Domain.Aggregate("Bucket", {
  id: BucketId,
  state: BucketState,
  initial: { _tag: "Uncreated" },
  events: [BucketCreated, BucketRenamed, BucketUsedInAccount, BucketClosed, ...sharingEvents],
  evolve: {
    BucketCreated: (_, e) => ({
      _tag: "Open" as const,
      ownerId: e.ownerId,
      name: e.name,
      accounts: [],
      ...notShared,
    }),
    BucketRenamed: (s, e) => (s._tag === "Open" ? { ...s, name: e.name } : s),
    BucketUsedInAccount: (s, e) =>
      s._tag === "Open" ? { ...s, accounts: withAccount(s.accounts, e.accountId) } : s,
    BucketClosed: (s) =>
      s._tag === "Open"
        ? {
            _tag: "Closed" as const,
            ownerId: s.ownerId,
            members: s.members,
            accounts: s.accounts,
          }
        : s,
    MemberInvited: (s, e) => (s._tag === "Open" ? withInvited(s, e) : s),
    InvitationCancelled: (s, e) => (s._tag === "Open" ? withInvitationEnded(s, e) : s),
    InvitationDeclined: (s, e) => (s._tag === "Open" ? withInvitationEnded(s, e) : s),
    MemberJoined: (s, e) => (s._tag === "Open" ? withJoined(s, e) : s),
    MemberLeft: (s, e) => (s._tag === "Open" ? withLeft(s, e) : s),
    OwnershipHandedOver: (s, e) => (s._tag === "Open" ? withNewOwner(s, e) : s),
  },
  transitions: {
    AClosedBucketStaysClosed: ({ before, after }) =>
      before._tag !== "Closed" || after._tag === "Closed",
  },
}) {}
