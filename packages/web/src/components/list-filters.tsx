import { IconFilter } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const counted = (label: string, count: number) => (count === 0 ? label : `${label} (${count})`);

/** One button for all filters of a list, which says how many of them are on. */
export function ListFilters({
  count,
  children,
}: {
  readonly count: number;
  readonly children: ReactNode;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" />}>
        <IconFilter data-icon="inline-start" />
        {counted("Filters", count)}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">{children}</DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Chooses which values of one kind a list shows. With none chosen it shows them all. */
export function ListFilter<Choice extends string>({
  label,
  choices,
  chosen = [],
  onChange,
}: {
  readonly label: string;
  readonly choices: ReadonlyArray<{ readonly value: Choice; readonly name: string }>;
  readonly chosen?: ReadonlyArray<Choice>;
  readonly onChange: (chosen: ReadonlyArray<Choice>) => void;
}) {
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>{counted(label, chosen.length)}</DropdownMenuSubTrigger>
      <DropdownMenuSubContent>
        {choices.map(({ value, name }) => (
          <DropdownMenuCheckboxItem
            key={value}
            closeOnSelect={false}
            checked={chosen.includes(value)}
            onCheckedChange={(isChosen) =>
              onChange(isChosen ? [...chosen, value] : chosen.filter((one) => one !== value))
            }
          >
            {name}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}
