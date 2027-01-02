import { hasProblem } from "@/lib/accounts";
import { money } from "@/lib/format";
import type { Account } from "@/lib/queries";

/** An account's balance, with a ring that fills as its money is set aside. */
export function BalanceCell({ account }: { readonly account: Account }) {
  const { balance, unallocated, overdrawn, overEarmarked } = account;
  const isWrong = hasProblem(account);
  const setAside = balance > 0 ? (balance - unallocated) / balance : 0;
  return (
    <div className="flex items-center gap-2.5">
      <Ring filled={isWrong ? 1 : setAside} isWrong={isWrong} />
      <div className="tabular-nums">
        <p className="text-sm font-medium">{money(balance, account)}</p>
        {overdrawn && <p className="text-destructive">Overdrawn by {money(-balance, account)}</p>}
        {overEarmarked && (
          <p className="text-destructive">Over-earmarked by {money(-unallocated, account)}</p>
        )}
        {!isWrong && (
          <p className="text-muted-foreground">
            {unallocated === balance
              ? "All unallocated"
              : `${money(unallocated, account)} unallocated`}
          </p>
        )}
      </div>
    </div>
  );
}

/** Says nothing that the text beside it doesn't, so screen readers skip it. */
function Ring({ filled, isWrong }: { readonly filled: number; readonly isWrong: boolean }) {
  const circle = { cx: 18, cy: 18, r: 14, strokeWidth: 5 };
  return (
    <svg viewBox="0 0 36 36" aria-hidden className="size-8 shrink-0 fill-none">
      <circle {...circle} className="stroke-border" />
      <circle
        {...circle}
        className={isWrong ? "stroke-destructive" : "stroke-primary"}
        pathLength={100}
        strokeDasharray={`${filled * 100} 100`}
        transform="rotate(-90 18 18)"
      />
    </svg>
  );
}
