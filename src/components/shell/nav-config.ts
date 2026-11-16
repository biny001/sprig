import type { ComponentType, SVGProps } from "react";
import {
  ArchiveIcon,
  HomeIcon,
  TabArchiveIcon,
  TabBookmarksIcon,
  TabHomeIcon,
  TabProfileIcon,
  TabTopicsIcon,
  TopicsIcon,
} from "@/components/icons/shell-icons";
import type { Role } from "@/lib/viewer";

type NavIcon = ComponentType<SVGProps<SVGSVGElement> & { strokeWidth?: number | string }>;
type TabIcon = ComponentType<SVGProps<SVGSVGElement> & { active?: boolean }>;

type NavEntry<I> = {
  href: string;
  label: string;
  icon: I;
  /** Needs a signed-in viewer: guests see the padlock badge (the page itself shows a sign-in prompt). */
  requiresAuth?: boolean;
};

export type NavItem<I> = Omit<NavEntry<I>, "requiresAuth"> & {
  /** Shows the small padlock badge on the icon. */
  locked: boolean;
};

// Desktop top bar: public reading routes. Bookmarks + Notifications are icon buttons for signed-in viewers.
const topNav: NavEntry<NavIcon>[] = [
  { href: "/", label: "Home", icon: HomeIcon },
  { href: "/archive", label: "Archive", icon: ArchiveIcon },
  { href: "/topics", label: "Topics", icon: TopicsIcon },
  { href: "/about", label: "About", icon: TabProfileIcon },
];

// Mobile bottom tab bar. "About" is the author page (no per-reader profile page yet).
const mobileTabs: NavEntry<TabIcon>[] = [
  { href: "/", label: "Home", icon: TabHomeIcon },
  { href: "/archive", label: "Archive", icon: TabArchiveIcon },
  { href: "/topics", label: "Topics", icon: TabTopicsIcon },
  { href: "/bookmarks", label: "Saved", icon: TabBookmarksIcon, requiresAuth: true },
  { href: "/about", label: "About", icon: TabProfileIcon },
];

function withLocks<I>(items: NavEntry<I>[], role: Role): NavItem<I>[] {
  return items.map(({ requiresAuth, ...item }) => ({ ...item, locked: role === "guest" && Boolean(requiresAuth) }));
}

export const topNavFor = (role: Role) => withLocks(topNav, role);
export const mobileTabsFor = (role: Role) => withLocks(mobileTabs, role);

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
