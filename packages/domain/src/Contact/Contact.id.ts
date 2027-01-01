import * as Schema from "effect/Schema";

export const ContactId = Schema.String.pipe(Schema.brand("ContactId"));
export type ContactId = typeof ContactId.Type;
