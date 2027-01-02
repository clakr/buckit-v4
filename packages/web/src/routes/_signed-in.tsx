import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { type ReactNode, useEffect } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { PageLoading } from "@/components/page-loading";
import { SiteHeader } from "@/components/site-header";
import { SidebarProvider } from "@/components/ui/sidebar";
import type { User } from "@/components/user-menu";
import { sessionQuery } from "@/lib/auth";

export const Route = createFileRoute("/_signed-in")({
  beforeLoad: async ({ context: { queryClient } }) => {
    const session = await queryClient.fetchQuery(sessionQuery);
    if (!session) {
      // They may have signed in by the next time it is asked.
      queryClient.removeQueries({ queryKey: sessionQuery.queryKey });
      throw redirect({ to: "/sign-in" });
    }
    return { user: session.user };
  },
  component: SignedIn,
  pendingComponent: () => (
    <Layout>
      <PageLoading />
    </Layout>
  ),
});

function SignedIn() {
  const { user } = Route.useRouteContext();
  // Another tab may have signed out since, or signed in as someone else.
  const { data: session } = useQuery({
    ...sessionQuery,
    staleTime: Infinity,
    refetchOnWindowFocus: "always",
  });
  const isSomeoneElse = session?.user.id !== user.id;
  useEffect(() => {
    if (isSomeoneElse) window.location.reload();
  }, [isSomeoneElse]);
  return (
    <Layout user={user}>
      <Outlet />
    </Layout>
  );
}

/** Without a user while it isn't known yet who is signed in. */
function Layout({ user, children }: { readonly user?: User; readonly children: ReactNode }) {
  return (
    <div className="[--header-height:calc(--spacing(14))]">
      <SidebarProvider
        className="flex flex-col"
        defaultOpen={!document.cookie.includes("sidebar_state=false")}
      >
        <SiteHeader />
        <div className="flex flex-1">
          <AppSidebar user={user} />
          <div className="flex min-w-0 flex-1 flex-col gap-4 p-4">{children}</div>
        </div>
      </SidebarProvider>
    </div>
  );
}
