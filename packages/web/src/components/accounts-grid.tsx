import {
  IconArrowDown,
  IconArrowsSort,
  IconArrowUp,
  IconChevronLeft,
  IconChevronRight,
  IconX,
} from "@tabler/icons-react";
import { Link, Navigate, useNavigate } from "@tanstack/react-router";
import {
  columnFilteringFeature,
  columnVisibilityFeature,
  createColumnHelper,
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
import { ListFilter } from "@/components/list-filter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  type AccountColumn,
  accountColumns,
  type AccountsSearch,
  accountState,
  accountStates,
  type Sharing,
  sharingNames,
  stateNames,
} from "@/lib/accounts";
import { money } from "@/lib/format";
import { peopleNames } from "@/lib/people";
import type { Account } from "@/lib/queries";

const pageSize = 10;

const features = tableFeatures({
  columnFilteringFeature,
  columnVisibilityFeature,
  rowPaginationFeature,
  rowSortingFeature,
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
        <Link to="/accounts/$accountId" params={{ accountId: original.accountId }}>
          {original.name}
        </Link>
      ),
    }),
    // Accounts in one currency can keep different decimals, so amounts compare as whole units.
    accessor(({ balance, decimals }) => balance / 10 ** decimals, {
      id: "balance",
      header: accountColumns.balance,
      sortFn: byNumber,
      cell: ({ row: { original } }) => money(original.balance, original),
    }),
    accessor(({ unallocated, decimals }) => unallocated / 10 ** decimals, {
      id: "unallocated",
      header: accountColumns.unallocated,
      sortFn: byNumber,
      cell: ({ row: { original } }) => money(original.unallocated, original),
    }),
    accessor(({ people }) => peopleNames(people, userId) || undefined, {
      id: "people",
      header: accountColumns.people,
      sortFn: byText,
      sortUndefined: "last",
      filterFn: ({ original }, _, chosen: ReadonlyArray<Sharing>) =>
        chosen.includes(sharingOf(original)),
    }),
    accessor(accountState, {
      id: "state",
      header: accountColumns.state,
      sortFn: byText,
      filterFn: ({ original }, _, chosen: ReadonlyArray<string>) =>
        accountStates(original).some((state) => chosen.includes(state)),
    }),
    // Not shown, as amounts already say it: it is there to filter and group by.
    accessor("currency", {
      sortFn: byText,
      filterFn: ({ original }, _, chosen: ReadonlyArray<string>) =>
        chosen.includes(original.currency),
    }),
  ]);

const columnVisibility = { currency: false };

/** Amounts in different currencies don't compare, so they are sorted within each currency. */
const sortingBy = (sort: AccountColumn, desc: boolean) => [
  ...(sort === "balance" || sort === "unallocated" ? [{ id: "currency", desc: false }] : []),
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
  const { name, currency, state, sharing, sort = "name", descending = false, page = 1 } = search;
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
        { id: "people", value: sharing },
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
  const isFiltered = [name, currency, state, sharing].some((value) => value !== undefined);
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
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        <NameSearch name={name} onChange={(text) => show({ name: text || undefined }, true)} />
        <ListFilter
          label="Currency"
          choices={[...new Set(accounts.map((account) => account.currency))]
            .sort()
            .map((value) => ({ value: String(value), name: value }))}
          chosen={currency}
          onChange={(chosen) => show({ currency: chosen })}
        />
        <ListFilter
          label="State"
          choices={choicesOf(stateNames).filter(({ value }) => value !== "closed" || search.all)}
          chosen={state}
          onChange={(chosen) => show({ state: chosen })}
        />
        <ListFilter
          label="Sharing"
          choices={choicesOf(sharingNames)}
          chosen={sharing}
          onChange={(chosen) => show({ sharing: chosen })}
        />
        {isFiltered && (
          <Button
            variant="ghost"
            onClick={() =>
              show({ name: undefined, currency: undefined, state: undefined, sharing: undefined })
            }
          >
            <IconX data-icon="inline-start" />
            Clear filters
          </Button>
        )}
      </div>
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
    </div>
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
    <Input
      type="search"
      aria-label="Search accounts by name"
      placeholder="Search accounts"
      className="sm:w-64"
      value={text}
      onChange={({ currentTarget: { value } }) => {
        sent.current = value;
        setText(value);
        onChange(value);
      }}
    />
  );
}
