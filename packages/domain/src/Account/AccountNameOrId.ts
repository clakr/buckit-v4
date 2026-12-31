import * as Schema from "effect/Schema";

export const AccountNameOrId = Schema.String.annotate({
  description: "The account's whole name, ignoring case and spacing, or its ID.",
});
