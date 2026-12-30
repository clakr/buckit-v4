import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { UserId } from "../User.id.ts";
import { AccountId } from "./Account.id.ts";
import { AccountOpened } from "./OpenAccount.command.ts";

export class Account extends Domain.Aggregate("Account", {
  id: AccountId,
  state: Schema.Union([
    Schema.TaggedStruct("Unopened", {}),
    Schema.TaggedStruct("Open", { ownerId: UserId, name: Schema.String, balance: Amount }),
  ]),
  initial: { _tag: "Unopened" },
  events: [AccountOpened],
  evolve: {
    AccountOpened: (_, e) => ({
      _tag: "Open" as const,
      ownerId: e.ownerId,
      name: e.name,
      balance: e.openingBalance,
    }),
  },
}) {}
