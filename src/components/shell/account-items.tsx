"use client";

import { Fragment } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Bookmark,
  LogIn,
  LogOut,
  Mail,
  MailCheck,
  MessageSquareText,
  Moon,
  PenLine,
  Settings,
  Share2,
  Sun,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { AuthorBadge } from "@/components/icons/brand-icons";
import { RailAvatar } from "@/components/rail/rail-avatar";
import { useSubscribed } from "@/components/rail/use-subscribed";
import { useTheme } from "@/components/theme-toggle";
import { loginHref } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";
import type { Role, Viewer } from "@/lib/viewer";
import { copyText, toast } from "./toast";
import { UserAvatar } from "./user-avatar";

// One source for the account actions of both account surfaces: the desktop top-bar menu ("menu") and the mobile
// bottom sheet ("sheet"). The sheet also carries what desktop keeps as top-bar buttons (Notifications, Subscribe),
// since below md there is no top bar.

export type AccountSurface = "menu" | "sheet";

export type AccountItem = {
  id: string;
  label: string;
  icon: LucideIcon;
  href?: string;
  onSelect?: () => void;
  /** Flips in place (theme): the menu/sheet stays open. */
  keepOpen?: boolean;
  /** Icon in brand green (e.g. "Subscribed"). */
  accent?: boolean;
  destructive?: boolean;
  /** Draws a separator above the item. */
  separated?: boolean;
};

// Real sign-out: POST /auth/signout (GET would let any page or image tag log people out). A throwaway form does the POST
// as a full navigation, so the server clears the session cookies and the app reloads signed out (303 to the home page).
function postSignOut() {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = "/auth/signout";
  document.body.appendChild(form);
  form.submit();
}

// PREVIEW ONLY (Supabase not configured): forget the `?as=` role and reload the page as a guest.
function previewSignOut(pathname: string) {
  try {
    sessionStorage.removeItem("sprig:as");
  } catch {}
  window.location.assign(pathname);
}

const pick = (...items: (AccountItem | false)[]) => items.filter((i): i is AccountItem => i !== false);

/** Account actions for `role` on `surface`. Pass `onSubscribe` to include Subscribe (sheet only). */
export function useAccountItems(role: Role, surface: AccountSurface, { onSubscribe }: { onSubscribe?: () => void } = {}) {
  const pathname = usePathname();
  const { dark, toggle: toggleTheme } = useTheme();
  const { subscribed } = useSubscribed();
  const sheet = surface === "sheet";

  const signIn: AccountItem = { id: "sign-in", label: "Sign in", icon: LogIn, href: loginHref(pathname) };
  const write: AccountItem = { id: "write", label: "Write", icon: PenLine, href: "/write" };
  const notifications: AccountItem = { id: "notifications", label: "Notifications", icon: Bell, href: "/notifications" };
  const bookmarks: AccountItem = { id: "bookmarks", label: "Bookmarks", icon: Bookmark, href: "/bookmarks" };
  const subscribe: AccountItem | false = sheet && onSubscribe !== undefined && {
    id: "subscribe",
    label: subscribed ? "Subscribed" : "Subscribe",
    icon: subscribed ? MailCheck : Mail,
    accent: subscribed,
    onSelect: onSubscribe,
  };
  // Share the blog (replaces the old Invite card): native share sheet on touch devices, copy link elsewhere.
  const invite: AccountItem = {
    id: "invite",
    label: "Invite a friend",
    icon: Share2,
    onSelect: async () => {
      const url = window.location.origin;
      if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
        try {
          await navigator.share({ title: "Sprig", text: "Come read Sprig with me.", url });
          return;
        } catch (e) {
          if ((e as DOMException).name === "AbortError") return;
        }
      }
      if (await copyText(url)) toast("Invite link copied");
      else toast("Couldn’t copy the link", { error: true });
    },
  };
  const settings: AccountItem = { id: "settings", label: "Settings", icon: Settings, onSelect: () => toast("Settings are on the way") };
  const feedback: AccountItem = {
    id: "feedback",
    label: "Send feedback",
    icon: MessageSquareText,
    onSelect: () => toast("Thanks! Feedback form coming soon"),
  };
  const theme: AccountItem = {
    id: "theme",
    label: dark ? "Light mode" : "Dark mode",
    icon: dark ? Sun : Moon,
    onSelect: toggleTheme,
    keepOpen: true,
  };
  const signOut: AccountItem = {
    id: "sign-out",
    label: "Sign out",
    icon: LogOut,
    destructive: true,
    separated: true,
    onSelect: isSupabaseConfigured() ? postSignOut : () => previewSignOut(pathname),
  };

  if (role === "guest") return pick(signIn, subscribe, theme);
  if (role === "reader") return pick(sheet && notifications, bookmarks, subscribe, invite, settings, !sheet && feedback, theme, signOut);
  return pick(sheet && write, sheet && notifications, invite, settings, theme, signOut);
}

const itemClass = {
  menu: "flex h-10 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-[14px] font-semibold tracking-tight text-foreground outline-none transition-colors hover:bg-muted focus-visible:bg-muted",
  sheet:
    "flex h-12 w-full cursor-pointer items-center gap-3.5 rounded-2xl px-3 text-left text-[15px] font-semibold tracking-tight text-foreground outline-none transition-colors hover:bg-muted focus-visible:bg-muted active:bg-muted",
};
const iconClass = { menu: "h-[18px] w-[18px] shrink-0 text-muted-foreground", sheet: "h-5 w-5 shrink-0 text-muted-foreground" };
const separatorClass = { menu: "mx-1.5 my-1 h-px bg-border/60", sheet: "mx-2 my-1.5 h-px bg-border/60" };

/** Renders account items as menu items ("menu") or plain sheet rows ("sheet"). `onClose` runs before each action. */
export function AccountItemList({ items, surface, onClose }: { items: AccountItem[]; surface: AccountSurface; onClose: () => void }) {
  return items.map((item) => {
    const Icon = item.icon;
    const className = cn(
      itemClass[surface],
      item.destructive && "text-destructive hover:bg-destructive/10 hover:text-destructive focus-visible:bg-destructive/10 active:bg-destructive/10",
    );
    const select = () => {
      if (!item.keepOpen) onClose();
      item.onSelect?.();
    };
    const role = surface === "menu" ? "menuitem" : undefined;
    const content = (
      <>
        <Icon
          className={cn(iconClass[surface], item.accent && "text-primary", item.destructive && "text-destructive")}
          strokeWidth={1.9}
          aria-hidden="true"
        />
        {item.label}
      </>
    );
    return (
      <Fragment key={item.id}>
        {item.separated ? <div role="separator" className={separatorClass[surface]} /> : null}
        {item.href ? (
          <Link href={item.href} role={role} onClick={select} className={className}>
            {content}
          </Link>
        ) : (
          <button type="button" role={role} onClick={select} className={className}>
            {content}
          </button>
        )}
      </Fragment>
    );
  });
}

/**
 * The viewer's avatar: the author's gradient avatar (same as feed + rail), a reader's initial avatar, or for a
 * guest the initial "G" (`guest="initial"`) or a neutral person glyph (`guest="glyph"`, mobile).
 */
export function AccountAvatar({
  viewer,
  role,
  guest = "initial",
  className,
}: {
  viewer: Viewer | null;
  role: Role;
  guest?: "initial" | "glyph";
  className?: string;
}) {
  // An uploaded photo wins for everyone; without one: the author keeps the gradient avatar, readers the initial.
  if (viewer?.avatarUrl) {
    return <UserAvatar name={viewer.name} src={viewer.avatarUrl} className={className} />;
  }
  if (role === "author" && viewer) {
    return <RailAvatar name={viewer.name} label={viewer.initial} className={cn("size-10 [&>span]:text-[19px] [&>span]:font-medium", className)} />;
  }
  if (!viewer && guest === "glyph") {
    return (
      <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground", className)}>
        <UserRound className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden="true" />
      </span>
    );
  }
  return <UserAvatar name={viewer?.name ?? "Guest"} className={className} />;
}

/** Second line under the viewer's name: @handle, author badge, or "Not signed in". */
export function AccountSubtitle({ viewer, role }: { viewer: Viewer | null; role: Role }) {
  if (role === "reader" && viewer) {
    return (
      <>
        <span className="truncate">@{viewer.handle}</span>
      </>
    );
  }
  if (role === "author") {
    return (
      <>
        <AuthorBadge className="h-3.5 w-3.5 shrink-0" />
        Author
      </>
    );
  }
  return <>Not signed in</>;
}
