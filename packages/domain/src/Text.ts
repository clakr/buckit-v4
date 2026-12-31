/** Counts what a reader sees as characters, however accents are stored. */
export const isLongerThan = (text: string, longest: number): boolean =>
  [...text.normalize("NFC")].length > longest;
