import { createFileRoute, Link, linkOptions, Outlet, redirect } from "@tanstack/react-router";
import { sessionQuery } from "@/lib/auth";

export const Route = createFileRoute("/_signed-in")({
  beforeLoad: async ({ context: { queryClient } }) => {
    const session = await queryClient.fetchQuery(sessionQuery);
    if (!session) throw redirect({ to: "/sign-in" });
    return { user: session.user };
  },
  component: SignedIn,
});

const pages = [
  { name: "Overview", link: linkOptions({ to: "/" }) },
  { name: "Accounts", link: linkOptions({ to: "/accounts" }) },
  { name: "Buckets", link: linkOptions({ to: "/buckets" }) },
  { name: "Goals", link: linkOptions({ to: "/goals" }) },
  { name: "Debts", link: linkOptions({ to: "/debts" }) },
  { name: "Distributions", link: linkOptions({ to: "/distributions" }) },
  { name: "Activity log", link: linkOptions({ to: "/activity" }) },
  { name: "Settings", link: linkOptions({ to: "/settings" }) },
  { name: "Invitations", link: linkOptions({ to: "/invitations" }) },
  { name: "Connected agents", link: linkOptions({ to: "/agents" }) },
];

function SignedIn() {
  return (
    <>
      <nav>
        <ul>
          {pages.map(({ name, link }) => (
            <li key={name}>
              <Link {...link}>{name}</Link>
            </li>
          ))}
        </ul>
      </nav>
      <Outlet />
    </>
  );
}
