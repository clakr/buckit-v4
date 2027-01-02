import { money } from "@/lib/format";
import type { Bucket } from "@/lib/queries";

/** An amount in each currency, a line for each. */
export function Amounts({ amounts }: { readonly amounts: Bucket["totals"] }) {
  if (amounts.length === 0) return "Nothing";
  return amounts.map((one) => (
    <p key={`${one.currency}:${one.decimals}`}>{money(one.amount, one)}</p>
  ));
}
