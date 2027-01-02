import type { ShownAccount } from "@buckit/domain/Account/shownAccount";
import type { ShownBucket } from "@buckit/domain/Bucket/shownBucket";
import type { DebtEntry } from "@buckit/domain/Debt/debtEntry";
import type { ShownDebt } from "@buckit/domain/Debt/shownDebt";
import type { ShownDistributionPlan } from "@buckit/domain/DistributionPlan/shownDistributionPlan";
import type { ShownGoal } from "@buckit/domain/Goal/shownGoal";
import type { Overview as OverviewQuery } from "@buckit/domain/Overview/Overview.query";
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { type ActivityPage, type Entry, nextPage, pageAddress } from "@/lib/activity";
import { read } from "@/lib/read";

// Each is named, so that a page's type can refer to it without the domain's own types.
type AccountFields = typeof ShownAccount.Type;
export interface Account extends AccountFields {}
type BucketFields = typeof ShownBucket.Type;
export interface Bucket extends BucketFields {}
type GoalFields = typeof ShownGoal.Type;
export interface Goal extends GoalFields {}
type DebtFields = typeof ShownDebt.Type;
export interface Debt extends DebtFields {}
type PlanFields = typeof ShownDistributionPlan.Type;
export interface Plan extends PlanFields {}
type OverviewFields = (typeof OverviewQuery)["~result"];
export interface Overview extends OverviewFields {}

/** What a list leaves out unless it is asked for: what is closed, ended or settled. */
export interface ListSearch {
  readonly all?: true;
}

export const listSearch = ({ all }: Record<string, unknown>): ListSearch =>
  all === true || all === "true" ? { all: true } : {};

const listAddress = (address: string, { all }: ListSearch) =>
  all === true ? `${address}?all=true` : address;

const oneAddress = (address: string, id: string) => `${address}/${encodeURIComponent(id)}`;

export const overviewQuery = queryOptions({
  queryKey: ["overview"],
  queryFn: (): Promise<Overview> => read("/api/overview"),
});

export const accountsQuery = (search: ListSearch) =>
  queryOptions({
    queryKey: ["accounts", search],
    queryFn: (): Promise<ReadonlyArray<Account>> => read(listAddress("/api/accounts", search)),
  });

export const accountQuery = (accountId: string) =>
  queryOptions({
    queryKey: ["account", accountId],
    queryFn: (): Promise<Account> => read(oneAddress("/api/accounts", accountId)),
  });

export const accountEntriesQuery = (accountId: string) =>
  infiniteQueryOptions({
    queryKey: ["account", accountId, "entries"],
    queryFn: ({ pageParam }): Promise<ActivityPage> =>
      read(pageAddress(`${oneAddress("/api/accounts", accountId)}/entries`, pageParam)),
    ...nextPage,
  });

export const bucketsQuery = (search: ListSearch) =>
  queryOptions({
    queryKey: ["buckets", search],
    queryFn: (): Promise<ReadonlyArray<Bucket>> => read(listAddress("/api/buckets", search)),
  });

export const bucketQuery = (bucketId: string) =>
  queryOptions({
    queryKey: ["bucket", bucketId],
    queryFn: (): Promise<Bucket> => read(oneAddress("/api/buckets", bucketId)),
  });

export const goalsQuery = (search: ListSearch) =>
  queryOptions({
    queryKey: ["goals", search],
    queryFn: (): Promise<ReadonlyArray<Goal>> => read(listAddress("/api/goals", search)),
  });

export const goalQuery = (goalId: string) =>
  queryOptions({
    queryKey: ["goal", goalId],
    queryFn: (): Promise<Goal> => read(oneAddress("/api/goals", goalId)),
  });

export const debtsQuery = (search: ListSearch) =>
  queryOptions({
    queryKey: ["debts", search],
    queryFn: (): Promise<ReadonlyArray<Debt>> => read(listAddress("/api/debts", search)),
  });

export interface DebtDetails extends Debt {
  readonly entries: ReadonlyArray<typeof DebtEntry.Type>;
  readonly agentNames: ActivityPage["agentNames"];
}

export const debtQuery = (debtId: string) =>
  queryOptions({
    queryKey: ["debt", debtId],
    queryFn: (): Promise<DebtDetails> => read(oneAddress("/api/debts", debtId)),
  });

/** A debt's entries in the form of the activity log, which shows them the same way. */
export const debtEntriesOf = (debt: DebtDetails): ReadonlyArray<Entry> => {
  const { debtId, direction, currency, decimals, contact } = debt;
  return debt.entries.map((entry) => ({
    ...entry,
    contact,
    debt: { debtId, direction, currency, decimals },
  }));
};

export const plansQuery = (search: ListSearch) =>
  queryOptions({
    queryKey: ["distribution-plans", search],
    queryFn: (): Promise<ReadonlyArray<Plan>> =>
      read(listAddress("/api/distribution-plans", search)),
  });
