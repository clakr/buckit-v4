import * as Domain from "@alchemy.run/domain";
import { EntryId } from "./Entry.id.ts";

export class EntryIsDistribution extends Domain.Rejection(
  "EntryIsDistribution",
  { entryId: EntryId },
  {
    description:
      "The entry, whose ID is returned, distributed money or reversed that. A distribution is reversed only as a whole, with reverse_distribution. Its reversal is final: to have it back, distribute the money again.",
  },
) {}
