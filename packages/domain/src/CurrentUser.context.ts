import * as Domain from "@alchemy.run/domain";
import { UserId } from "./User.id.ts";

export class CurrentUser extends Domain.RequestContext<CurrentUser>()(
  "Buckit/CurrentUser",
  UserId,
) {}
