import { CommandIdReused } from "@alchemy.run/domain";
import { type Step, Story } from "@alchemy.run/domain/Story";
import * as Layer from "effect/Layer";
import { Account } from "../src/Account/Account.aggregate.ts";
import { AccountId } from "../src/Account/Account.id.ts";
import { AccountNameClaim } from "../src/Account/AccountNameClaim.aggregate.ts";
import { accountNameClaimId } from "../src/Account/AccountNameClaim.id.ts";
import { AccountNameClaimed, AccountOpened } from "../src/Account/OpenAccount.command.ts";
import { AgentId } from "../src/Agent.id.ts";
import { BuckitHandlers } from "../src/Buckit.model.ts";
import { Currency } from "../src/Currency.ts";
import { CurrentAgent } from "../src/CurrentAgent.context.ts";
import { CurrentUser } from "../src/CurrentUser.context.ts";
import { UserId } from "../src/User.id.ts";
import { MemoryEntryStore } from "./MemoryEntryStore.ts";

export const handlers = BuckitHandlers.pipe(Layer.provide(MemoryEntryStore));

export const ana = UserId.make("user-ana");
export const ben = UserId.make("user-ben");
export const agent = AgentId.make("agent-1");
export const savings = Account.ref(AccountId.make("0b0e7a52-5d0c-4c53-9a53-0d6f6f0f7a01"));
export const cash = Account.ref(AccountId.make("0b0e7a52-5d0c-4c53-9a53-0d6f6f0f7a02"));

export const as = (user: UserId) => Story.provide(CurrentUser, user);
export const throughAgent = Story.provide(CurrentAgent, agent);

export const opened = {
  ownerId: ana,
  name: "BPI Savings",
  currency: Currency.make("PHP"),
  decimals: 2,
  openingBalance: 150_050,
  date: "2025-12-31",
  userId: ana,
  agentId: agent,
};

export const listed = {
  accountId: savings.id,
  ownerId: ana,
  name: "BPI Savings",
  currency: Currency.make("PHP"),
  decimals: 2,
  balance: 150_050,
  overdrawn: false,
};

export const nameOf = (owner: UserId, name: string) =>
  AccountNameClaim.ref(accountNameClaimId(owner, name));

export const given = (account: typeof savings, event: AccountOpened) =>
  [
    Story.given(account, event),
    Story.given(nameOf(event.ownerId, event.name), new AccountNameClaimed({ accountId: account.id })),
  ] as const;

// Story.rejected takes only what a command declares, and the framework adds this one to them all.
export const refusedAsReused = (commandId: string): Step =>
  Story.rejected(new CommandIdReused({ commandId }));
