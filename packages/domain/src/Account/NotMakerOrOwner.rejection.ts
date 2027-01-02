import * as Domain from "@alchemy.run/domain";
import { EntryId } from "./Entry.id.ts";

export class NotMakerOrOwner extends Domain.Rejection(
  "NotMakerOrOwner",
  { entryId: EntryId },
  {
    description:
      "On a shared account, only the user who made an entry or the account's owner can reverse it. When it paid on a debt, only the user whose debt it is can.",
  },
) {}
