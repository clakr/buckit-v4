import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth";

export const Route = createFileRoute("/_signed-in/")({ component: Home });

function Home() {
  const { user, queryClient } = Route.useRouteContext();
  const navigate = Route.useNavigate();
  const signOut = useMutation({
    mutationFn: async () => {
      const { error } = await authClient.signOut();
      if (error) throw new Error("Could not sign out", { cause: error });
    },
    onSuccess: async () => {
      queryClient.clear();
      await navigate({ to: "/sign-in" });
    },
  });

  return (
    <main>
      <h1>Buckit</h1>
      <p>Signed in as {user.email}</p>
      <Button disabled={signOut.isPending} onClick={() => signOut.mutate()}>
        Sign out
      </Button>
      {signOut.isError && <p role="alert">You are still signed in. Try again.</p>}
    </main>
  );
}
