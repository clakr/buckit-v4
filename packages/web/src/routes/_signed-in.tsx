import { createFileRoute, redirect } from "@tanstack/react-router";
import { sessionQuery } from "@/lib/auth";

export const Route = createFileRoute("/_signed-in")({
  beforeLoad: async ({ context: { queryClient } }) => {
    const session = await queryClient.fetchQuery(sessionQuery);
    if (!session) throw redirect({ to: "/sign-in" });
    return { user: session.user };
  },
});
