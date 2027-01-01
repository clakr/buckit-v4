import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";

/** The time zone of the user who is asking, or null until they set one. */
export class CurrentTimeZone extends Domain.RequestContext<CurrentTimeZone>()(
  "Buckit/CurrentTimeZone",
  Schema.NullOr(Schema.String),
) {}
