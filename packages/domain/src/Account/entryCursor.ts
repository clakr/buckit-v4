import type { EntryPosition, StoredEntry } from "./EntryStore.ts";

const cursorAt = ({ date, place }: EntryPosition) => `${date}:${place}`;

/** The position that a cursor stands for, or nothing when it isn't one. */
export const positionAt = (cursor: string): EntryPosition | undefined => {
  const [, date, place] = /^(\d{4}-\d{2}-\d{2}):(\d{1,15})$/.exec(cursor) ?? [];
  return date === undefined || place === undefined ? undefined : { date, place: Number(place) };
};

/** A page of entries and the cursor of the next, from a read that asked for one entry more. */
export const entryPage = (stored: ReadonlyArray<StoredEntry>, take: number) => {
  const page = stored.slice(0, take);
  const last = page.at(-1);
  return {
    page: page.map(({ entry }) => entry),
    cursor: stored.length > take && last !== undefined ? cursorAt(last) : null,
  };
};
