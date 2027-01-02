import type { ShownSettings } from "@buckit/domain/Settings/shownSettings";
import { queryOptions } from "@tanstack/react-query";
import { read } from "@/lib/read";

type SettingsFields = typeof ShownSettings.Type;
/** Named, so that a page's type can refer to it without the domain's own types. */
export interface Settings extends SettingsFields {}

export const settingsQuery = queryOptions({
  queryKey: ["settings"],
  queryFn: (): Promise<Settings> => read("/api/settings"),
});
