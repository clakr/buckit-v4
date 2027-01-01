import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { AgentId } from "../Agent.id.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { unitFields } from "../perCurrency.ts";
import { Session } from "../Session.middleware.ts";
import { UnknownCurrency } from "../UnknownCurrency.rejection.ts";
import { UserId } from "../User.id.ts";

export class HomeCurrencySet extends Domain.Event("HomeCurrencySet", {
  ...unitFields,
  userId: UserId,
  agentId: AgentId,
}) {}

export class SetHomeCurrency extends Domain.Command(
  "SetHomeCurrency",
  {
    middleware: [Session],
    input: {
      ownerId: UserId.annotate({ description: "The ID of the user whose settings these are." }),
      homeCurrency: Schema.String.annotate({
        description: "The uppercase ISO 4217 code of the currency, such as PHP.",
      }),
    },
    events: [HomeCurrencySet],
    rejects: [NotOwner, UnknownCurrency],
  },
  {
    description:
      "Set or change the user's home currency, the one their estimated total is in. No account or recorded amount changes.",
  },
) {}
