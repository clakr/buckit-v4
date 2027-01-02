import * as Effect from "effect/Effect";
import type { HistoryStore } from "../History/HistoryStore.ts";
import type { Runtime } from "../Runtime.ts";
import { usersOf } from "../Sharing/members.ts";
import type { Usable } from "../Sharing/reader.ts";
import type { UserId } from "../User.id.ts";

interface Made {
  /** What it was recorded on. */
  readonly stream: string;
  readonly userId: UserId;
}

/**
 * Tells whether a reader ever shared something with the user who recorded a change. Only a release
 * can be by a stranger: closing a shared bucket, for one, releases money in accounts that whoever
 * closed it isn't on.
 */
export const knownMakers = (
  { ofKinds }: Pick<HistoryStore["Service"], "ofKinds">,
  releases: ReadonlyArray<Made>,
  { accounts, buckets, goals }: Pick<Usable, "accounts" | "buckets" | "goals">,
): Effect.Effect<(made: Made) => boolean, never, Runtime> => {
  const sharers = new Set([...accounts, ...buckets, ...goals].flatMap(usersOf));
  const byStranger = releases.filter(({ userId }) => !sharers.has(userId));
  if (byStranger.length === 0) return Effect.succeed(() => true);
  const streams = [...new Set(byStranger.map(({ stream }) => stream))];
  return ofKinds(streams, ["AccountOpened", "MemberJoined"]).pipe(
    Effect.map((everOn) => (made: Made) => {
      const isSame = ({ stream, userId }: Made) => stream === made.stream && userId === made.userId;
      return (
        !byStranger.some(isSame) ||
        everOn.some(
          ({ stream, event }) => "userId" in event && isSame({ stream, userId: event.userId }),
        )
      );
    }),
  );
};
