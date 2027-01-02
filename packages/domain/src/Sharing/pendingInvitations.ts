import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { emailKey } from "../Email.ts";
import { Person } from "../People.ts";
import type { UserId } from "../User.id.ts";
import { Invitations } from "./Invitations.view.ts";
import { isInvited } from "./members.ts";
import { reader } from "./reader.ts";
import { type SharedThing, sharedThingFields, sharedThingOf } from "./sharedThing.ts";
import { personWith } from "./shownPeople.ts";

/** An invitation as the person who got it reads it. It names exactly one of the three. */
export const ShownInvitation = Schema.Struct({
  ...sharedThingFields,
  name: Schema.String,
  owner: Person,
});

/** Reads the invitations that wait for a user's answer. */
export const pendingInvitations = Effect.gen(function* () {
  const invitations = yield* Invitations;
  const { accountWith, bucketWith, goalWith, named } = yield* reader;

  const invitedThing = Effect.fn(function* ({ accountId, bucketId, goalId }: SharedThing) {
    if (accountId !== undefined) return yield* accountWith(accountId);
    if (bucketId !== undefined) return yield* bucketWith(bucketId);
    return goalId === undefined ? null : yield* goalWith(goalId);
  });

  return Effect.fn(function* (userId: UserId) {
    const [user] = yield* named([userId]);
    if (user === undefined) return [];
    const email = emailKey(user.email);
    const waiting = Option.getOrElse(yield* invitations.get(email).pipe(Effect.orDie), () => []);
    const things = yield* Effect.forEach(waiting, invitedThing);
    // What has ended since keeps its invitations, which can't be answered any more.
    const open = things.flatMap((thing) =>
      thing !== null &&
      isInvited(thing, email) &&
      !("closed" in thing && thing.closed) &&
      !("state" in thing && thing.state === "abandoned")
        ? [thing]
        : [],
    );
    const owners =
      open.length === 0 ? [] : yield* named([...new Set(open.map(({ ownerId }) => ownerId))]);
    return open.map((thing): typeof ShownInvitation.Type => ({
      ...sharedThingOf(
        "accountId" in thing
          ? { accountId: thing.accountId }
          : "bucketId" in thing
            ? { bucketId: thing.bucketId }
            : { goalId: thing.goalId },
      ),
      name: thing.name,
      owner: personWith(thing.ownerId, owners),
    }));
  });
});
