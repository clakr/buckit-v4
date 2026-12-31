import * as Schema from "effect/Schema";

export const BucketNameOrId = Schema.String.annotate({
  description:
    "The bucket's whole name, ignoring case and spacing, or its ID. A closed bucket's name finds it only when no open bucket has that name.",
});
