import type { Account } from "@/lib/queries";

/** The columns of the accounts page. Their keys are what the address sorts by. */
export const accountColumns = {
  name: "Account",
  balance: "Balance",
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

export const isInState = (account: Account, state: AccountState) =>
  accountStates(account).includes(state);

export const isProblem = (state: AccountState) =>
  state === "overdrawn" || state === "overEarmarked";

export const hasProblem = (account: Account) => accountStates(account).some(isProblem);

export const accountState = (account: Account) => {
  const [first, ...others] = accountStates(account).map((state) => stateNames[state]);
  return [first, ...others.map((name) => name.toLowerCase())].join(", ");
};

/** How the accounts page shows its list. What is left out is as the page starts. */
export interface AccountsSearch {
  readonly name?: string;
  readonly currency?: ReadonlyArray<string>;
  /** The chosen tab. Without one it is the tab of open accounts. */
  readonly state?: Exclude<AccountState, "open">;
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

/** The tab of open accounts is the one the page starts with, so the address doesn't name it. */
export const tabOf = (value: unknown) =>
  isKeyOf(stateNames)(value) && value !== "open" ? value : undefined;

/** Leaves out what it doesn't understand, as anyone can type an address. */
export const accountsSearch = (search: Record<string, unknown>): AccountsSearch => {
  const page = Number(search["page"]);
  return {
    name: isText(search["name"]) ? search["name"] : undefined,
    currency: chosen(search["currency"], isText),
    state: tabOf(search["state"]),
    sharing: chosen(search["sharing"], isKeyOf(sharingNames)),
    sort: isKeyOf(accountColumns)(search["sort"]) ? search["sort"] : undefined,
    descending: String(search["descending"]) === "true" ? true : undefined,
    page: Number.isInteger(page) && page > 1 ? page : undefined,
  };
};
