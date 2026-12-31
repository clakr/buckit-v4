import * as Schema from "effect/Schema";

export const AccountNameOrId = Schema.String.annotate({
  description:
    "The account's whole name, ignoring case and spacing, or its ID. A closed account's name finds it only when no open account has that name.",
});
