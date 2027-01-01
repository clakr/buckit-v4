import { isLongerThan } from "./Text.ts";

export const longestName = 100;

export const nameKey = (name: string): string =>
  name.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();

export const isBlank = (name: string): boolean => /^[\s\p{Cf}]*$/u.test(name);

export const isTooLong = (name: string): boolean => isLongerThan(name, longestName);

export const byName = (a: { readonly name: string }, b: { readonly name: string }): number =>
  nameKey(a.name).localeCompare(nameKey(b.name), "en");

/**
 * The things whose whole name or ID this is, and the open ones whose names only contain it. Closed
 * things free their names, so one is found by its name only when no open thing has it.
 */
export const matchingName = <Named extends { readonly name: string; readonly closed?: boolean }>(
  things: ReadonlyArray<Named>,
  idOf: (thing: Named) => string,
  text: string,
) => {
  const wanted = nameKey(text);
  const named = ({ name }: Named) => nameKey(name) === wanted;
  const matches = things.filter(
    (thing) => idOf(thing) === wanted || (!thing.closed && named(thing)),
  );
  return {
    matches: matches.length > 0 ? matches : things.filter(named),
    similar: things.filter(({ name, closed }) => !closed && nameKey(name).includes(wanted)),
  };
};
