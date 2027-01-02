import { AgentId } from "../Agent.id.ts";
import { UserId } from "../User.id.ts";
import { sharedThingFields } from "./sharedThing.ts";

/** What every event about sharing says: of which thing, and who did it. */
export const sharingEventFields = {
  ...sharedThingFields,
  userId: UserId,
  agentId: AgentId,
};
