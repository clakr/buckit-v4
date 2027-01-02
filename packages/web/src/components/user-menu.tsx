import { IconLogout, IconSelector } from "@tabler/icons-react";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { signOut } from "@/lib/auth";

export interface User {
  readonly name: string;
  readonly email: string;
  readonly image?: string | null;
}

export function UserMenu({ user }: { readonly user: User }) {
  const { isMobile } = useSidebar();
  const navigate = useNavigate();
  const signingOut = useMutation({
    mutationFn: signOut,
    // The reload leaves nothing of this user for the next one. Leaving for the sign-in page
    // directly would keep this page in the browser, for its Back button.
    onSuccess: async () => {
      await navigate({ to: "/sign-in" });
      window.location.reload();
    },
  });
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                className="aria-expanded:bg-muted aria-expanded:text-foreground"
              />
            }
          >
            <Avatar>
              {user.image && <AvatarImage src={user.image} alt="" />}
              <AvatarFallback>{user.name.slice(0, 1).toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">{user.name}</span>
              <span className="truncate text-xs">{user.email}</span>
            </div>
            <IconSelector className="ml-auto size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="min-w-56 rounded-lg"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuItem disabled={signingOut.isPending} onSelect={() => signingOut.mutate()}>
              <IconLogout />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {signingOut.isError && <p role="alert">You are still signed in. Try again.</p>}
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

export function UserMenuLoading() {
  return (
    <div className="flex h-12 items-center gap-2 p-2">
      <Skeleton className="size-8 rounded-full" />
      <div className="grid flex-1 gap-1">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-3 w-32" />
      </div>
    </div>
  );
}
