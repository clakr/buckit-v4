import * as Schema from "effect/Schema";

export const ContactNameOrId = Schema.String.annotate({
  description: "The contact's whole name, ignoring case and spacing, or its ID.",
});
