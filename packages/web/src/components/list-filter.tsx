import { IconFilter } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/** Chooses which values of one column a list shows. With none chosen it shows them all. */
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
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" />}>
        <IconFilter data-icon="inline-start" />
        {chosen.length === 0 ? label : `${label} (${chosen.length})`}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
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
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
