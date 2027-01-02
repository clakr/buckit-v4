import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/auth";

export const Route = createFileRoute("/_signed-in/")({ component: Home });

function Home() {
  const { user, queryClient } = Route.useRouteContext();
  const navigate = Route.useNavigate();
  const signingOut = useMutation({
    mutationFn: signOut,
    onSuccess: async () => {
      queryClient.clear();
      await navigate({ to: "/sign-in" });
    },
  });

  return (
    <main>
      <h1>Buckit</h1>
      <p>Signed in as {user.email}</p>
      <p>
        <Link to="/activity">Activity log</Link>
      </p>
      <p>
        <Link to="/invitations">Invitations</Link>
      </p>
      <p>
        <Link to="/agents">Connected agents</Link>
      </p>
      <Button disabled={signingOut.isPending} onClick={() => signingOut.mutate()}>
        Sign out
      </Button>
      {signingOut.isError && <p role="alert">You are still signed in. Try again.</p>}
    </main>
  );
}
