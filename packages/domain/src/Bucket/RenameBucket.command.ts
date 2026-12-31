import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { AgentId } from "../Agent.id.ts";
import { BlankName } from "../BlankName.rejection.ts";
import { NameChanged } from "../NameChanged.rejection.ts";
import { NameTooLong } from "../NameTooLong.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { UserId } from "../User.id.ts";
import { BucketId } from "./Bucket.id.ts";
import { BucketIsClosed } from "./BucketIsClosed.rejection.ts";
import { BucketNameClaimed } from "./BucketNameClaimed.event.ts";
import { BucketNameFreed } from "./BucketNameFreed.event.ts";
import { BucketNameTaken } from "./BucketNameTaken.rejection.ts";
import { BucketNotFound } from "./BucketNotFound.rejection.ts";

export class BucketRenamed extends Domain.Event("BucketRenamed", {
  ownerId: UserId,
  name: Schema.String,
  userId: UserId,
  agentId: AgentId,
}) {}

export class RenameBucket extends Domain.Command(
  "RenameBucket",
  {
    middleware: [Session],
    input: {
      bucketId: BucketId,
      ownerId: UserId,
      currentName: Schema.String,
      name: Schema.String.annotate({ description: "The bucket's new name." }),
    },
    events: [BucketRenamed, BucketNameFreed, BucketNameClaimed],
    rejects: [
      NotOwner,
      BucketNotFound,
      BucketIsClosed,
      BlankName,
      NameTooLong,
      NameChanged,
      BucketNameTaken,
    ],
    reply: recordedReply,
  },
  {
    description:
      "Give a bucket another name. Its old name can then be used for another bucket.",
  },
) {}
