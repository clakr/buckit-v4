import * as Schema from "effect/Schema";

export const BucketNameOrId = Schema.String.annotate({
  description: "The bucket's whole name, ignoring case and spacing, or its ID.",
});
