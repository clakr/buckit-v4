import type { EntryId } from "../Account/Entry.id.ts";
import { DebtId } from "./Debt.id.ts";

/** The debt that an entry ID names. Text that isn't an entry ID still gives one, but no entry has its place. */
export const debtIdOf = (id: EntryId): DebtId => DebtId.make(id.slice(0, id.lastIndexOf(":")));
