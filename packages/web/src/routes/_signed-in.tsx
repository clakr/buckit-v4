import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { AppSidebar } from "@/components/app-sidebar";
import { SiteHeader } from "@/components/site-header";
import { SidebarProvider } from "@/components/ui/sidebar";
import { sessionQuery } from "@/lib/auth";

export const Route = createFileRoute("/_signed-in")({
  beforeLoad: async ({ context: { queryClient } }) => {
    const session = await queryClient.fetchQuery(sessionQuery);
    if (!session) throw redirect({ to: "/sign-in" });
    return { user: session.user };
  },
  component: SignedIn,
});

function SignedIn() {
  const { user } = Route.useRouteContext();
  return (
    <div className="[--header-height:calc(--spacing(14))]">
      <SidebarProvider
        className="flex flex-col"
        defaultOpen={!document.cookie.includes("sidebar_state=false")}
      >
        <SiteHeader />
        <div className="flex flex-1">
          <AppSidebar user={user} />
          <div className="flex min-w-0 flex-1 flex-col gap-4 p-4">
            <Outlet />
          </div>
        </div>
      </SidebarProvider>
    </div>
  );
}
