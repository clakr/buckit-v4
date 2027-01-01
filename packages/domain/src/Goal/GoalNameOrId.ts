import * as Schema from "effect/Schema";

export const GoalNameOrId = Schema.String.annotate({
  description:
    "The goal's whole name, ignoring case and spacing, or its ID. The name of an achieved or abandoned goal finds it only when no open goal has that name.",
});
