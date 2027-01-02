import * as Context from "effect/Context";
import type * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { UserId } from "./User.id.ts";

/** A user as the people they share something with see them. */
export const Person = Schema.Struct({
  userId: UserId,
  name: Schema.String,
  email: Schema.String,
});

/** Knows who the users are, which only signing in tells. */
export class People extends Context.Service<
  People,
  {
    /** Those of these users that are known. */
    readonly named: (
      userIds: ReadonlyArray<UserId>,
    ) => Effect.Effect<ReadonlyArray<typeof Person.Type>>;
  }
>()("Buckit/People") {}
