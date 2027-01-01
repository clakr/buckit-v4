/**
 * Reads and writes the part of an address after the `?` as plain text. By default the router reads
 * numbers and lists out of it and writes them back differently, which breaks the signature on an
 * agent's request.
 */
export const parseSearch = (search: string): Record<string, string | string[]> => {
  const params = new URLSearchParams(search);
  return Object.fromEntries(
    [...new Set(params.keys())].map((key) => {
      const [first = "", ...rest] = params.getAll(key);
      return [key, rest.length === 0 ? first : [first, ...rest]];
    }),
  );
};

export const stringifySearch = (search: Record<string, unknown>) => {
  const params = new URLSearchParams(
    Object.entries(search).flatMap(([key, value]) =>
      value === undefined ? [] : [value].flat().map((each) => [key, String(each)]),
    ),
  ).toString();
  return params === "" ? "" : `?${params}`;
};
