import type { Account, ListSearch } from "@/lib/queries";
import { listSearch } from "@/lib/queries";

/** The columns of a list of accounts. Their keys are what the address sorts by. */
export const accountColumns = {
  name: "Account",
  balance: "Balance",
  unallocated: "Unallocated funds",
  people: "Shared with",
  state: "State",
} as const;

export type AccountColumn = keyof typeof accountColumns;

export const stateNames = {
  open: "Open",
  overdrawn: "Overdrawn",
  overEarmarked: "Over-earmarked",
  closed: "Closed",
} as const;

export type AccountState = keyof typeof stateNames;

export const sharingNames = { shared: "Shared", notShared: "Not shared" } as const;

export type Sharing = keyof typeof sharingNames;

export const accountStates = (account: Account): ReadonlyArray<AccountState> =>
  account.closed
    ? ["closed"]
    : [
        "open",
        ...(account.overdrawn ? (["overdrawn"] as const) : []),
        ...(account.overEarmarked ? (["overEarmarked"] as const) : []),
      ];

export const accountState = (account: Account) => {
  const [first, ...others] = accountStates(account).map((state) => stateNames[state]);
  return [first, ...others.map((name) => name.toLowerCase())].join(", ");
};

/** How the accounts page shows its list. What is left out is as the page starts. */
export interface AccountsSearch extends ListSearch {
  readonly name?: string;
  readonly currency?: ReadonlyArray<string>;
  readonly state?: ReadonlyArray<AccountState>;
  readonly sharing?: ReadonlyArray<Sharing>;
  readonly sort?: AccountColumn;
  readonly descending?: true;
  readonly page?: number;
}

const isKeyOf =
  <Names extends object>(names: Names) =>
  (key: unknown): key is keyof Names =>
    typeof key === "string" && Object.hasOwn(names, key);

const isText = (value: unknown): value is string => typeof value === "string" && value !== "";

/** Nothing chosen is the same as no filter. */
const chosen = <Choice>(value: unknown, isChoice: (one: unknown) => one is Choice) => {
  const choices = [value].flat().filter(isChoice);
  return choices.length === 0 ? undefined : choices;
};

/** Leaves out what it doesn't understand, as anyone can type an address. */
export const accountsSearch = (search: Record<string, unknown>): AccountsSearch => {
  const { all } = listSearch(search);
  const isState = isKeyOf(stateNames);
  const page = Number(search["page"]);
  return {
    all,
    name: isText(search["name"]) ? search["name"] : undefined,
    currency: chosen(search["currency"], isText),
    state: chosen(
      search["state"],
      (one): one is AccountState => isState(one) && (one !== "closed" || all === true),
    ),
    sharing: chosen(search["sharing"], isKeyOf(sharingNames)),
    sort: isKeyOf(accountColumns)(search["sort"]) ? search["sort"] : undefined,
    descending: String(search["descending"]) === "true" ? true : undefined,
    page: Number.isInteger(page) && page > 1 ? page : undefined,
  };
};
