import * as Domain from "@alchemy.run/domain";
import * as Layer from "effect/Layer";
import { Account } from "./Account/Account.aggregate.ts";
import { AccountDetails, AccountDetailsLive } from "./Account/AccountDetails.query.ts";
import { AccountList, AccountListLive } from "./Account/AccountList.query.ts";
import { AccountNameClaim } from "./Account/AccountNameClaim.aggregate.ts";
import { AccountOpening } from "./Account/AccountOpening.decision.ts";
import { AccountSummary } from "./Account/AccountSummary.view.ts";
import { EntryIndex, EntryIndexLive } from "./Account/EntryIndex.projection.ts";
import { EntryList, EntryListLive } from "./Account/EntryList.query.ts";
import { OwnedAccounts } from "./Account/OwnedAccounts.view.ts";

export class Buckit extends Domain.Model("Buckit", {
  aggregates: [Account, AccountNameClaim],
  decisions: [AccountOpening],
  views: [AccountSummary, OwnedAccounts],
  projections: [EntryIndex],
  queries: [AccountDetails, AccountList, EntryList],
}) {}

export const BuckitHandlers = Layer.mergeAll(
  AccountDetailsLive,
  AccountListLive,
  EntryIndexLive,
  EntryListLive,
);
