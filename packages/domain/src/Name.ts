import { isLongerThan } from "./Text.ts";

export const longestName = 100;

export const nameKey = (name: string): string =>
  name.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();

export const isBlank = (name: string): boolean => /^[\s\p{Cf}]*$/u.test(name);

export const isTooLong = (name: string): boolean => isLongerThan(name, longestName);

export const byName = (a: { readonly name: string }, b: { readonly name: string }): number =>
  nameKey(a.name).localeCompare(nameKey(b.name), "en");
