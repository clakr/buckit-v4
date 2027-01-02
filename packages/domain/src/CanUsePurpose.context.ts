import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";

/**
 * Whether the current user is the owner or a member of the bucket or goal that a request takes money
 * from. Only then can they spend what others set aside for it.
 */
export class CanUsePurpose extends Domain.RequestContext<CanUsePurpose>()(
  "Buckit/CanUsePurpose",
  Schema.Boolean,
) {}
