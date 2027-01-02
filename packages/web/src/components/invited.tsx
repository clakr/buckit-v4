import type { Bucket } from "@/lib/queries";

/** Only the owner gets to see these. */
export function Invited({ invited = [] }: { readonly invited?: Bucket["invited"] | undefined }) {
  return invited.length > 0 && <p>Invited, but not joined yet: {invited.join(", ")}</p>;
}
