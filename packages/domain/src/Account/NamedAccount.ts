import * as Schema from "effect/Schema";
import { AccountId } from "./Account.id.ts";

export const NamedAccount = Schema.Struct({ accountId: AccountId, name: Schema.String });
