import * as Schema from "effect/Schema";
import { EntryId } from "../Account/Entry.id.ts";
import { AccountEntry, entryKinds } from "../Account/EntryStore.ts";
import { NamedAccount } from "../Account/NamedAccount.ts";
import { OtherSide } from "../Account/otherSide.ts";
import { AgentId } from "../Agent.id.ts";
import { Amount } from "../Amount.ts";
import { NamedBucket } from "../Bucket/NamedBucket.ts";
import { Currency } from "../Currency.ts";
import { unitFields } from "../perCurrency.ts";
import { UserId } from "../User.id.ts";

const { amount, date, note, reverses } = AccountEntry.fields;

const ChangedBucket = Schema.Struct({ ...NamedBucket.fields, change: Amount });

/** An entry as the activity log shows it, whether it was recorded on an account or not. */
export const ActivityLogEntry = Schema.Struct({
  kind: Schema.Literals([
    ...entryKinds,
    "accountRenamed",
    "accountClosed",
    "bucketCreated",
    "bucketRenamed",
    "bucketClosed",
    "homeCurrenciesSet",
    "timeZoneSet",
  ]).annotate({ description: "What changed. An account opens with its openingBalance." }),
  entryId: Schema.optionalKey(EntryId).annotate({
    description: "For an entry of an account, its ID, the same one that list_entries shows.",
  }),
  account: Schema.optionalKey(Schema.Struct({ ...NamedAccount.fields, ...unitFields })).annotate({
    description:
      "The account it was recorded on, with the name it has now. Amounts are in its currency.",
  }),
  bucket: Schema.optionalKey(NamedBucket).annotate({
    description: "The bucket that was created, renamed or closed, with the name it has now.",
  }),
  amount: Schema.optionalKey(amount),
  earmark: Schema.optionalKey(ChangedBucket).annotate({
    description:
      "What the entry did to a bucket: above zero when it set money aside, below when it took some back.",
  }),
  otherEarmark: Schema.optionalKey(ChangedBucket).annotate({
    description:
      "What the entry did to a second bucket, for an earmark move or the reversal of one: there, `earmark` is the bucket the money moved to and this the one it came from.",
  }),
  otherSide: Schema.optionalKey(
    Schema.Struct({
      ...OtherSide.fields,
      name: Schema.String,
      currency: Schema.optionalKey(unitFields.currency),
      decimals: Schema.optionalKey(unitFields.decimals),
    }),
  ).annotate({
    description:
      "For a transfer or the reversal of one, its entry on the other account, which the log shows by itself too.",
  }),
  reverses,
  name: Schema.optionalKey(Schema.Struct({ before: Schema.String, after: Schema.String })).annotate(
    { description: "For a rename, the name before and after it." },
  ),
  homeCurrencies: Schema.optionalKey(
    Schema.Struct({ before: Schema.Array(Currency), after: Schema.Array(Currency) }),
  ).annotate({ description: "For a change of home currencies, all of them before and after it." }),
  timeZone: Schema.optionalKey(
    Schema.Struct({ before: Schema.NullOr(Schema.String), after: Schema.String }),
  ).annotate({
    description: "For a change of time zone, the one before, null when there was none, and after.",
  }),
  date: Schema.optionalKey(date).annotate({
    description:
      "The date it happened, for an entry of an account. Anything else happened when it was recorded.",
  }),
  recordedAt: Schema.String,
  userId: UserId,
  agentId: AgentId,
  note,
});
