import { isLongerThan } from "./Text.ts";

export const longestName = 100;

export const nameKey = (name: string): string =>
  name.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();

export const isBlank = (name: string): boolean => /^[\s\p{Cf}]*$/u.test(name);

export const isTooLong = (name: string): boolean => isLongerThan(name, longestName);

export const byName = (a: { readonly name: string }, b: { readonly name: string }): number =>
  nameKey(a.name).localeCompare(nameKey(b.name), "en");

/** The things whose whole name or ID this is, and those whose names only contain it. */
export const matchingName = <Named extends { readonly name: string }>(
  things: ReadonlyArray<Named>,
  idOf: (thing: Named) => string,
  text: string,
) => {
  const wanted = nameKey(text);
  return {
    matches: things.filter((thing) => idOf(thing) === wanted || nameKey(thing.name) === wanted),
    similar: things.filter(({ name }) => nameKey(name).includes(wanted)),
  };
};
