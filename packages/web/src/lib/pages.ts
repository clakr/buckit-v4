import {
  IconArrowsSplit,
  IconBucket,
  IconBuildingBank,
  IconHistory,
  IconLayoutDashboard,
  IconMail,
  IconReceipt,
  IconRobot,
  IconSettings,
  IconTarget,
} from "@tabler/icons-react";
import { linkOptions, useLocation } from "@tanstack/react-router";

const overview = [
  { name: "Overview", icon: IconLayoutDashboard, link: linkOptions({ to: "/" }) },
] as const;

const money = [
  { name: "Accounts", icon: IconBuildingBank, link: linkOptions({ to: "/accounts" }) },
  { name: "Buckets", icon: IconBucket, link: linkOptions({ to: "/buckets" }) },
  { name: "Goals", icon: IconTarget, link: linkOptions({ to: "/goals" }) },
  { name: "Debts", icon: IconReceipt, link: linkOptions({ to: "/debts" }) },
  { name: "Distributions", icon: IconArrowsSplit, link: linkOptions({ to: "/distributions" }) },
] as const;

const sharing = [
  { name: "Invitations", icon: IconMail, link: linkOptions({ to: "/invitations" }) },
  { name: "Connected agents", icon: IconRobot, link: linkOptions({ to: "/agents" }) },
] as const;

const secondary = [
  { name: "Activity log", icon: IconHistory, link: linkOptions({ to: "/activity" }) },
  { name: "Settings", icon: IconSettings, link: linkOptions({ to: "/settings" }) },
] as const;

export const pages = { overview, money, sharing, secondary };

const allPages = [...overview, ...money, ...sharing, ...secondary];
export type Page = (typeof allPages)[number];

/**
 * The page that the address belongs to, already while it loads, and whether the address is
 * that of one thing in the page's list.
 */
export const useCurrentPage = (): { readonly page?: Page; readonly isDetail: boolean } => {
  const pathname = useLocation({ select: (location) => location.pathname });
  const page = allPages.find(
    ({ link: { to } }) => pathname === to || (to !== "/" && pathname.startsWith(`${to}/`)),
  );
  return { page, isDetail: page !== undefined && pathname !== page.link.to };
};
