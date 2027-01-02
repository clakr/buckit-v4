import { IconBucket } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { type User, UserMenu, UserMenuLoading } from "@/components/user-menu";
import { type Page, pages, useCurrentPage } from "@/lib/pages";

export function AppSidebar({ user }: { readonly user?: User }) {
  const { setOpenMobile } = useSidebar();
  return (
    <Sidebar className="top-(--header-height) h-[calc(100svh-var(--header-height))]!">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              render={<Link to="/" onClick={() => setOpenMobile(false)} />}
            >
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                <IconBucket className="size-4" />
              </div>
              <span className="truncate text-sm font-medium">Buckit</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent role="navigation" aria-label="Pages">
        <PageLinks pages={pages.overview} />
        <PageLinks label="Money" pages={pages.money} />
        <PageLinks label="Sharing and agents" pages={pages.sharing} />
        <PageLinks pages={pages.secondary} size="sm" className="mt-auto" />
      </SidebarContent>
      <SidebarFooter>{user ? <UserMenu user={user} /> : <UserMenuLoading />}</SidebarFooter>
    </Sidebar>
  );
}

function PageLinks({
  label,
  pages: shown,
  size = "default",
  className,
}: {
  readonly label?: string;
  readonly pages: ReadonlyArray<Page>;
  readonly size?: "default" | "sm";
  readonly className?: string;
}) {
  const { setOpenMobile } = useSidebar();
  const { page: current } = useCurrentPage();
  return (
    <SidebarGroup className={className}>
      {label !== undefined && <SidebarGroupLabel>{label}</SidebarGroupLabel>}
      <SidebarGroupContent>
        <SidebarMenu>
          {shown.map(({ name, icon: Icon, link }) => (
            <SidebarMenuItem key={name}>
              <SidebarMenuButton
                size={size}
                isActive={name === current?.name}
                render={<Link {...link} onClick={() => setOpenMobile(false)} />}
              >
                <Icon />
                <span>{name}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
