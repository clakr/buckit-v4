import * as Schema from "effect/Schema";

export const DebtId = Schema.String.pipe(Schema.brand("DebtId"));
export type DebtId = typeof DebtId.Type;
