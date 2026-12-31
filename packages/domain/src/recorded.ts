import * as Schema from "effect/Schema";

/**
 * What a command that reads several aggregates answers: what it recorded, not what it was asked.
 * The framework answers a reused request ID with the first reply to it, whichever command that
 * was, so they all reply in this one shape. The server then sees that the two differ.
 */
export const recordedReply = {
  command: Schema.String,
  input: Schema.Record(Schema.String, Schema.Union([Schema.String, Schema.Finite])),
};

/** A note as part of a reply's input, left out when there is none. */
export const noteOf = ({ note }: { readonly note?: string }): { readonly note?: string } =>
  note === undefined ? {} : { note };

/**
 * The event of a kind that a command recorded, for its reply. Where it records several of them,
 * `place` counts from zero. A command replies only about events it always records.
 */
export const recorded = <Event extends { readonly _tag: string }, Tag extends Event["_tag"]>(
  events: ReadonlyArray<Event>,
  tag: Tag,
  place = 0,
) => {
  const isOfKind = (event: Event): event is Extract<Event, { readonly _tag: Tag }> =>
    event._tag === tag;
  const event = events.filter(isOfKind)[place];
  if (event === undefined) throw new Error(`The command recorded no ${tag} at ${place}`);
  return event;
};
