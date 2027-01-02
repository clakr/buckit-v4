import {
  IconArrowDown,
  IconArrowsSort,
  IconArrowUp,
  IconChevronLeft,
  IconChevronRight,
  IconSearch,
  IconX,
} from "@tabler/icons-react";
import { Link, Navigate, useNavigate } from "@tanstack/react-router";
import {
  columnFacetingFeature,
  columnFilteringFeature,
  columnVisibilityFeature,
  createColumnHelper,
  createFacetedRowModel,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  type Row,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { useEffect, useMemo, useRef, useState } from "react";
import { BalanceCell } from "@/components/balance-cell";
import { ListFilter, ListFilters } from "@/components/list-filters";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  type AccountColumn,
  accountColumns,
  type AccountState,
  type AccountsSearch,
  accountStates,
  isInState,
  isProblem,
  type Sharing,
  sharingNames,
  stateNames,
  tabOf,
} from "@/lib/accounts";
import { peopleNames } from "@/lib/people";
import type { Account } from "@/lib/queries";

const pageSize = 10;

const features = tableFeatures({
  columnFacetingFeature,
  columnFilteringFeature,
  columnVisibilityFeature,
  rowPaginationFeature,
  rowSortingFeature,
  facetedRowModel: createFacetedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortedRowModel: createSortedRowModel(),
});

type AccountRow = Row<typeof features, Account>;

const byText = (a: AccountRow, b: AccountRow, column: string) =>
  a.getValue<string>(column).localeCompare(b.getValue<string>(column));

const byNumber = (a: AccountRow, b: AccountRow, column: string) =>
  a.getValue<number>(column) - b.getValue<number>(column);

const sharingOf = (account: Account): Sharing =>
  account.people === undefined ? "notShared" : "shared";

const { accessor, columns: asColumns } = createColumnHelper<typeof features, Account>();

const columnsFor = (userId: string) =>
  asColumns([
    accessor("name", {
      header: accountColumns.name,
      sortFn: byText,
      filterFn: ({ original }, _, text: string) =>
        original.name.toLocaleLowerCase().includes(text.trim().toLocaleLowerCase()),
      cell: ({ row: { original } }) => (
        <>
          <Link to="/accounts/$accountId" params={{ accountId: original.accountId }}>
            {original.name}
          </Link>
          {original.people && (
            <p className="text-muted-foreground">{peopleNames(original.people, userId)}</p>
          )}
        </>
      ),
    }),
    // Accounts in one currency can keep different decimals, so amounts compare as whole units.
    accessor(({ balance, decimals }) => balance / 10 ** decimals, {
      id: "balance",
      header: accountColumns.balance,
      sortFn: byNumber,
      cell: ({ row: { original } }) => <BalanceCell account={original} />,
    }),
    // The rest have no column of their own: they are there to filter by, and to sort balances within a currency.
    accessor("currency", {
      sortFn: byText,
      filterFn: ({ original }, _, chosen: ReadonlyArray<string>) =>
        chosen.includes(original.currency),
    }),
    accessor(sharingOf, {
      id: "sharing",
      filterFn: ({ original }, _, chosen: ReadonlyArray<Sharing>) =>
        chosen.includes(sharingOf(original)),
    }),
    accessor(accountStates, {
      id: "state",
      filterFn: ({ original }, _, state: AccountState) => isInState(original, state),
    }),
  ]);

const columnVisibility = { currency: false, sharing: false, state: false };

/** Amounts in different currencies don't compare, so they are sorted within each currency. */
const sortingBy = (sort: AccountColumn, desc: boolean) => [
  ...(sort === "balance" ? [{ id: "currency", desc: false }] : []),
  { id: sort, desc },
];

const choicesOf = <Value extends string>(names: Readonly<Record<Value, string>>) => {
  const choices: Array<{ readonly value: Value; readonly name: string }> = [];
  for (const value in names) choices.push({ value, name: names[value] });
  return choices;
};

export function AccountsGrid({
  accounts,
  userId,
  search,
}: {
  readonly accounts: ReadonlyArray<Account>;
  readonly userId: string;
  readonly search: AccountsSearch;
}) {
  const navigate = useNavigate({ from: "/accounts/" });
  const { name, currency, sharing, state = "open" } = search;
  const { sort = "name", descending = false, page = 1 } = search;
  const columns = useMemo(() => columnsFor(userId), [userId]);
  const table = useTable({
    features,
    columns,
    data: accounts,
    getRowId: ({ accountId }) => accountId,
    state: {
      columnVisibility,
      columnFilters: [
        { id: "name", value: name },
        { id: "currency", value: currency },
        { id: "state", value: state },
        { id: "sharing", value: sharing },
      ].filter(({ value }) => value !== undefined),
      sorting: sortingBy(sort, descending),
      pagination: { pageIndex: page - 1, pageSize },
    },
    autoResetPageIndex: false,
  });

  if (accounts.length === 0) return <p>There are no accounts.</p>;

  // Any change but to the page itself starts again from the first one.
  const show = (change: AccountsSearch, replace = false) =>
    navigate({ search: (before) => ({ ...before, page: undefined, ...change }), replace });
  const filtersOn = [currency, sharing].filter((value) => value !== undefined).length;
  const tabs = choicesOf(stateNames).filter(
    ({ value }) =>
      !isProblem(value) || value === state || accounts.some((account) => isInState(account, value)),
  );
  // Every account that the search and filters leave, whichever tab is chosen.
  const inAnyTab = table.getColumn("state")?.getFacetedRowModel().rows ?? [];
  const found = table.getFilteredRowModel().rows.length;
  const lastPage = Math.max(table.getPageCount(), 1);

  if (page > lastPage) {
    return (
      <Navigate
        from="/accounts/"
        search={(before) => ({ ...before, page: lastPage === 1 ? undefined : lastPage })}
        replace
      />
    );
  }

  return (
    <Tabs value={state} onValueChange={(value) => show({ state: tabOf(value) })} className="gap-4">
      <div className="overflow-x-auto pb-1.5">
        <TabsList variant="line" aria-label="Accounts by state">
          {tabs.map(({ value, name: title }) => (
            <TabsTrigger key={value} value={value}>
              {title}
              <Badge variant="secondary">
                {inAnyTab.filter(({ original }) => isInState(original, value)).length}
              </Badge>
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      <div className="flex flex-wrap gap-2">
        <NameSearch name={name} onChange={(text) => show({ name: text || undefined }, true)} />
        <ListFilters count={filtersOn}>
          <ListFilter
            label="Currency"
            choices={[...new Set(accounts.map((account) => account.currency))]
              .sort()
              .map((value) => ({ value: String(value), name: value }))}
            chosen={currency}
            onChange={(chosen) => show({ currency: chosen })}
          />
          {(sharing || accounts.some((account) => sharingOf(account) === "shared")) && (
            <ListFilter
              label="Sharing"
              choices={choicesOf(sharingNames)}
              chosen={sharing}
              onChange={(chosen) => show({ sharing: chosen })}
            />
          )}
        </ListFilters>
        {(name !== undefined || filtersOn > 0) && (
          <Button
            variant="ghost"
            onClick={() => show({ name: undefined, currency: undefined, sharing: undefined })}
          >
            <IconX data-icon="inline-start" />
            Clear filters
          </Button>
        )}
      </div>
      <TabsContent value={state} className="flex flex-col gap-4">
        <Table>
          <TableHeader>
            <TableRow>
              {choicesOf(accountColumns).map(({ value, name: title }) => {
                const isSorted = value === sort;
                const Arrow = !isSorted ? IconArrowsSort : descending ? IconArrowDown : IconArrowUp;
                return (
                  <TableHead
                    key={value}
                    aria-sort={isSorted ? (descending ? "descending" : "ascending") : undefined}
                  >
                    <Button
                      variant="ghost"
                      size="sm"
                      className="-ml-2.5"
                      onClick={() =>
                        show({
                          sort: value === "name" ? undefined : value,
                          descending: isSorted && !descending ? true : undefined,
                        })
                      }
                    >
                      {title}
                      <Arrow data-icon="inline-end" />
                    </Button>
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((row) => (
              <TableRow key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id}>
                    <table.FlexRender cell={cell} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
            {found === 0 && (
              <TableRow>
                <TableCell colSpan={Object.keys(accountColumns).length}>
                  No account matches.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        {lastPage > 1 && (
          <nav aria-label="Pages of accounts" className="flex items-center justify-end gap-2">
            <p className="text-xs">
              {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, found)} of {found}
            </p>
            <Button
              variant="outline"
              size="icon"
              aria-label="Previous page"
              disabled={page === 1}
              onClick={() => show({ page: page === 2 ? undefined : page - 1 })}
            >
              <IconChevronLeft />
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label="Next page"
              disabled={page === lastPage}
              onClick={() => show({ page: page + 1 })}
            >
              <IconChevronRight />
            </Button>
          </nav>
        )}
      </TabsContent>
    </Tabs>
  );
}

/** Keeps what is typed itself, because the address follows a moment later. */
function NameSearch({
  name = "",
  onChange,
}: {
  readonly name?: string;
  readonly onChange: (name: string) => void;
}) {
  const [text, setText] = useState(name);
  const sent = useRef(name);
  useEffect(() => {
    if (name === sent.current) return;
    sent.current = name;
    setText(name);
  }, [name]);
  return (
    <InputGroup className="w-auto flex-1 sm:max-w-64">
      <InputGroupAddon>
        <IconSearch />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        aria-label="Search accounts by name"
        placeholder="Search accounts"
        value={text}
        onChange={({ currentTarget: { value } }) => {
          sent.current = value;
          setText(value);
          onChange(value);
        }}
      />
    </InputGroup>
  );
}
