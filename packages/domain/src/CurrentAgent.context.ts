import * as Domain from "@alchemy.run/domain";
import { AgentId } from "./Agent.id.ts";

export class CurrentAgent extends Domain.RequestContext<CurrentAgent>()(
  "Buckit/CurrentAgent",
  AgentId,
) {}
