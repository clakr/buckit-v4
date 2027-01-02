import * as Domain from "@alchemy.run/domain";
import { UserId } from "../User.id.ts";

export class NotMember extends Domain.Rejection(
  "NotMember",
  { memberId: UserId },
  { description: "This user is not a member of it. Its people are listed wherever it is read." },
) {}
