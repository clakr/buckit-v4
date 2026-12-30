import * as Domain from "@alchemy.run/domain";
import * as Layer from "effect/Layer";
import { Account } from "./Account/Account.aggregate.ts";
import { AccountDetails, AccountDetailsLive } from "./Account/AccountDetails.query.ts";
import { AccountList, AccountListLive } from "./Account/AccountList.query.ts";
import { AccountNameClaim } from "./Account/AccountNameClaim.aggregate.ts";
import { AccountOpening } from "./Account/AccountOpening.decision.ts";
import { AccountSummary } from "./Account/AccountSummary.view.ts";
import { OwnedAccounts } from "./Account/OwnedAccounts.view.ts";

export class Buckit extends Domain.Model("Buckit", {
  aggregates: [Account, AccountNameClaim],
  decisions: [AccountOpening],
  views: [AccountSummary, OwnedAccounts],
  queries: [AccountDetails, AccountList],
}) {}

export const BuckitHandlers = Layer.mergeAll(AccountDetailsLive, AccountListLive);
