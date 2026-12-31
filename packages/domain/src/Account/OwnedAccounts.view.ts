import * as Domain from "@alchemy.run/domain";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { byName } from "../Name.ts";
import { UserId } from "../User.id.ts";
import { AccountId } from "./Account.id.ts";
import { AccountSummary, AccountSummaryState } from "./AccountSummary.view.ts";

export class OwnedAccounts extends Domain.View("OwnedAccounts", {
  from: [AccountSummary],
  key: UserId,
  keyOf: { AccountSummary: ({ state }) => state?.ownerId },
  state: Schema.Record(AccountId, AccountSummaryState),
  initial: {},
  evolve: {
    AccountSummary: (accounts, _, { source, state }) =>
      state ? { ...accounts, [source.id]: state } : accounts,
  },
}) {}

export const sortedAccounts = (
  owned: Option.Option<Readonly<Record<string, typeof AccountSummaryState.Type>>>,
) =>
  Object.values(Option.getOrElse(owned, () => ({}))).sort(byName);
