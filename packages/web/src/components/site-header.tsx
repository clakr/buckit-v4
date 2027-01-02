import { isMatch, Link, useMatches, useMatchRoute } from "@tanstack/react-router";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useCurrentPage } from "@/lib/pages";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 flex w-full items-center border-b bg-background">
      <div className="flex h-(--header-height) w-full items-center gap-2 px-4">
        <SidebarTrigger className="size-8" />
        <Breadcrumbs />
      </div>
    </header>
  );
}

function Breadcrumbs() {
  const page = useCurrentPage();
  const matchRoute = useMatchRoute();
  const opened = useMatches().find((match) => isMatch(match, "loaderData.crumb"))?.loaderData
    ?.crumb;
  if (!page) return null;
  return (
    <>
      <Separator
        orientation="vertical"
        className="mr-2 data-vertical:h-4 data-vertical:self-auto"
      />
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            {matchRoute(page.link) !== false ? (
              <BreadcrumbPage>{page.name}</BreadcrumbPage>
            ) : (
              <BreadcrumbLink render={<Link {...page.link} activeOptions={{ exact: true }} />}>
                {page.name}
              </BreadcrumbLink>
            )}
          </BreadcrumbItem>
          {opened !== undefined && (
            <>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{opened}</BreadcrumbPage>
              </BreadcrumbItem>
            </>
          )}
        </BreadcrumbList>
      </Breadcrumb>
    </>
  );
}
