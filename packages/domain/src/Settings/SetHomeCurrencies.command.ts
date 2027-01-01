import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { AgentId } from "../Agent.id.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { unitFields } from "../perCurrency.ts";
import { Session } from "../Session.middleware.ts";
import { UnknownCurrency } from "../UnknownCurrency.rejection.ts";
import { UserId } from "../User.id.ts";

export class HomeCurrenciesSet extends Domain.Event("HomeCurrenciesSet", {
  homeCurrencies: Schema.Array(Schema.Struct(unitFields)),
  userId: UserId,
  agentId: AgentId,
}) {}

export class SetHomeCurrencies extends Domain.Command(
  "SetHomeCurrencies",
  {
    middleware: [Session],
    input: {
      ownerId: UserId.annotate({ description: "The ID of the user whose settings these are." }),
      homeCurrencies: Schema.Array(Schema.String).annotate({
        description:
          "The uppercase ISO 4217 codes of all the home currencies, such as PHP, in the order to show them. An empty list leaves the user with none.",
      }),
    },
    events: [HomeCurrenciesSet],
    rejects: [NotOwner, UnknownCurrency],
  },
  {
    description:
      "Set or change the user's home currencies, the ones they see an estimated total in. The list replaces the one before, so to add a currency, send those the user already has as well. No account or recorded amount changes.",
  },
) {}
