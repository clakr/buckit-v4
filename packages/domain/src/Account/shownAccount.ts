import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { byPurposeName, namedPurpose, NamedPurpose } from "../namedPurpose.ts";
import { isShared } from "../Sharing/members.ts";
import type { Usable } from "../Sharing/reader.ts";
import { invitedField, shownInvited, peopleField, shownPeople } from "../Sharing/shownPeople.ts";
import { UserId } from "../User.id.ts";
import { AccountSummaryState } from "./AccountSummary.view.ts";
import { partsOf } from "./parts.ts";

const {
  spent: _,
  members: __,
  invited: ___,
  openerId: ____,
  others: _____,
  ...accountFields
} = AccountSummaryState.fields;

/** An account as a user reads it, with the names of the buckets and goals it holds money for. */
export const ShownAccount = Schema.Struct({
  ...accountFields,
  ...peopleField,
  ...invitedField,
  earmarks: Schema.Array(
    Schema.Struct({
      ...NamedPurpose.fields,
      amount: Amount,
      setAsideBy: Schema.optionalKey(
        Schema.Array(Schema.Struct({ userId: UserId, amount: Amount })),
      ).annotate({ description: "On a shared account, how much each of its people set aside." }),
    }),
  ),
});

export const shownAccount = (
  account: typeof AccountSummaryState.Type,
  { buckets, goals, people }: Pick<Usable, "buckets" | "goals" | "people">,
  userId: UserId,
): typeof ShownAccount.Type => {
  const { spent: _, members: __, invited: ___, openerId: ____, others: _____, ...own } = account;
  return {
    ...own,
    ...shownPeople(account, people),
    ...shownInvited(account, userId),
    earmarks: account.earmarks
      .map((earmark) => ({
        ...namedPurpose(earmark, { buckets, goals }),
        amount: earmark.amount,
        ...(isShared(account) ? { setAsideBy: partsOf(account, earmark, earmark.amount) } : {}),
      }))
      .sort(byPurposeName),
  };
};
