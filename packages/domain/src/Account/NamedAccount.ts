import * as Schema from "effect/Schema";
import { ownerField } from "../Sharing/shownPeople.ts";
import { AccountId } from "./Account.id.ts";

export const NamedAccount = Schema.Struct({ accountId: AccountId, name: Schema.String });

/** An account to pick from several. Two can have the same name when one is someone else's. */
export const MatchingAccount = Schema.Struct({ ...NamedAccount.fields, ...ownerField });
