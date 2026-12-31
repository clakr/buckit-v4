import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { AccountId } from "./Account.id.ts";
import { AccountNameClaimId } from "./AccountNameClaim.id.ts";
import { AccountNameClaimed } from "./AccountNameClaimed.event.ts";
import { AccountNameFreed } from "./AccountNameFreed.event.ts";

export class AccountNameClaim extends Domain.Aggregate("AccountNameClaim", {
  id: AccountNameClaimId,
  state: Schema.Union([
    Schema.TaggedStruct("Free", {}),
    Schema.TaggedStruct("Claimed", { accountId: AccountId }),
  ]),
  initial: { _tag: "Free" },
  events: [AccountNameClaimed, AccountNameFreed],
  evolve: {
    AccountNameClaimed: (_, e) => ({ _tag: "Claimed" as const, accountId: e.accountId }),
    AccountNameFreed: () => ({ _tag: "Free" as const }),
  },
  transitions: {
    AClaimedNameNeverPassesToAnotherAccount: ({ before, after }) =>
      before._tag === "Free" || after._tag === "Free" || after.accountId === before.accountId,
  },
}) {}
