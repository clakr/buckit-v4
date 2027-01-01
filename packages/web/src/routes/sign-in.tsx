import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { signInWithGoogle } from "@/lib/auth";

export const Route = createFileRoute("/sign-in")({
  validateSearch: ({ error }): { error?: string } => (typeof error === "string" ? { error } : {}),
  component: SignIn,
});

function SignIn() {
  const { error } = Route.useSearch();
  const signIn = useMutation({ mutationFn: signInWithGoogle });
  const failed = signIn.isError || (error !== undefined && error !== "not_invited");

  return (
    <main>
      <h1>Sign in to Buckit</h1>
      {error === "not_invited" && !signIn.isError && (
        <p role="alert">
          Buckit is invite-only, and the Google account you chose isn't on the invite list.
        </p>
      )}
      {failed && <p role="alert">Signing in didn't work. Try again.</p>}
      <Button disabled={signIn.isPending} onClick={() => signIn.mutate()}>
        Sign in with Google
      </Button>
    </main>
  );
}
