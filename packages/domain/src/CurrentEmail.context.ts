import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";

/** The address that the current user signs in with, as `emailKey` has it. */
export class CurrentEmail extends Domain.RequestContext<CurrentEmail>()(
  "Buckit/CurrentEmail",
  Schema.String,
) {}
