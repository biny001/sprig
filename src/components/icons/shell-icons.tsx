// Shell icon set (sidebar, tab bar, footer cards), 24x24 stroke icons.
// Icons marked "Hugeicons free (MIT)" use path data from @hugeicons/core-free-icons (stroke width adjusted); see
// THIRD_PARTY_NOTICES.md. Everything else is an original Sprig drawing in the same rounded stroke style.
import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { strokeWidth?: number | string };

function base(props: IconProps) {
  const { strokeWidth: _sw, ...rest } = props;
  void _sw;
  return {
    xmlns: "http://www.w3.org/2000/svg",
    width: 24,
    height: 24,
    viewBox: "0 0 24 24",
    fill: "none",
    "aria-hidden": true,
    ...rest,
  } as const;
}

/* ------------------------------------------------------------------ */
/* Brand                                                               */
/* ------------------------------------------------------------------ */

/** Original Sprig mark: a soft square with a two-leaf sprout cut out. */
export function SprigMark({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <rect x="0.5" y="0.5" width="23" height="23" rx="7.5" fill="var(--brand)" />
      <g className="fill-white dark:fill-black">
        <path d="M11.2 19.4V13.6h1.6v5.8a.8.8 0 0 1-1.6 0Z" />
        <path d="M12.2 14.2C8.6 14.4 6 12.2 5.6 8.1c3.9-.3 6.5 1.9 6.6 6.1Z" />
        <path d="M11.8 12.6c0-3.8 2.2-6.2 6.6-6.4.2 3.9-2.2 6.3-6.6 6.4Z" />
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Sidebar nav (desktop)                                               */
/* ------------------------------------------------------------------ */

// Hugeicons free (MIT): Home01Icon (outline) + Home12Icon (smile stroke)
export function HomeIcon({ strokeWidth = 1.8, ...props }: IconProps) {
  const s = { stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth } as const;
  return (
    <svg {...base(props)}>
      <path
        d="M3 11.9896V14.5C3 17.7998 3 19.4497 4.02513 20.4749C5.05025 21.5 6.70017 21.5 10 21.5H14C17.2998 21.5 18.9497 21.5 19.9749 20.4749C21 19.4497 21 17.7998 21 14.5V11.9896C21 10.3083 21 9.46773 20.6441 8.74005C20.2882 8.01237 19.6247 7.49628 18.2976 6.46411L16.2976 4.90855C14.2331 3.30285 13.2009 2.5 12 2.5C10.7991 2.5 9.76689 3.30285 7.70242 4.90855L5.70241 6.46411C4.37533 7.49628 3.71179 8.01237 3.3559 8.74005C3 9.46773 3 10.3083 3 11.9896Z"
        {...s}
      />
      <path d="M15.0011 15.5C14.2016 16.1224 13.1513 16.5 12.0011 16.5C10.8509 16.5 9.80062 16.1224 9.0011 15.5" {...s} />
    </svg>
  );
}

/** Original: archive box (lid + body + handle slot). */
export function ArchiveIcon({ strokeWidth = 1.8, ...props }: IconProps) {
  const s = { stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth } as const;
  return (
    <svg {...base(props)}>
      <path
        d="M2.5 6.5C2.5 5.0858 2.5 4.3787 2.9393 3.9393C3.3787 3.5 4.0858 3.5 5.5 3.5H18.5C19.9142 3.5 20.6213 3.5 21.0607 3.9393C21.5 4.3787 21.5 5.0858 21.5 6.5C21.5 7.9142 21.5 8.6213 21.0607 9.0607C20.6213 9.5 19.9142 9.5 18.5 9.5H5.5C4.0858 9.5 3.3787 9.5 2.9393 9.0607C2.5 8.6213 2.5 7.9142 2.5 6.5Z"
        {...s}
      />
      <path
        d="M4 9.5V14.5C4 17.7998 4 19.4497 5.0251 20.4749C6.0503 21.5 7.7002 21.5 11 21.5H13C16.2998 21.5 17.9497 21.5 18.9749 20.4749C20 19.4497 20 17.7998 20 14.5V9.5"
        {...s}
      />
      <path d="M10 13.5H14" {...s} />
    </svg>
  );
}

/** Original: a price tag with a soft tip (topics are tags). */
export function TopicsIcon({ strokeWidth = 1.8, ...props }: IconProps) {
  const s = { stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth } as const;
  return (
    <svg {...base(props)}>
      <path
        d="M2.5 9.6V5.5C2.5 4.0858 2.5 3.3787 2.9393 2.9393C3.3787 2.5 4.0858 2.5 5.5 2.5H9.6C10.43 2.5 10.84 2.5 11.21 2.65C11.58 2.81 11.87 3.1 12.46 3.68L20.1 11.33C21.37 12.6 21.37 14.66 20.1 15.93L15.93 20.1C14.66 21.37 12.6 21.37 11.33 20.1L3.68 12.46C3.1 11.87 2.81 11.58 2.65 11.21C2.5 10.84 2.5 10.43 2.5 9.6Z"
        {...s}
      />
      <path d="M9 7.5C9 8.3284 8.3284 9 7.5 9C6.6716 9 6 8.3284 6 7.5C6 6.6716 6.6716 6 7.5 6C8.3284 6 9 6.6716 9 7.5Z" {...s} />
    </svg>
  );
}

/** Original: bookmark ribbon with a title line. */
export function BookmarksIcon({ strokeWidth = 1.8, ...props }: IconProps) {
  const s = { stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth } as const;
  return (
    <svg {...base(props)}>
      <path
        d="M5 8C5 5.1716 5 3.7574 5.8787 2.8787C6.7574 2 8.1716 2 11 2H13C15.8284 2 17.2426 2 18.1213 2.8787C19 3.7574 19 5.1716 19 8V18.9C19 20.6 19 21.45 18.48 21.75C17.96 22.05 17.23 21.62 15.77 20.76L13.53 19.44C12.8 19.01 12.43 18.8 12 18.8C11.57 18.8 11.2 19.01 10.47 19.44L8.23 20.76C6.77 21.62 6.04 22.05 5.52 21.75C5 21.45 5 20.6 5 18.9V8Z"
        {...s}
      />
      <path d="M9.5 7H14.5" {...s} />
    </svg>
  );
}

// Hugeicons free (MIT): Notification01Icon
export function NotificationIcon({ strokeWidth = 1.8, ...props }: IconProps) {
  const s = { stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth } as const;
  return (
    <svg {...base(props)}>
      <path d="M15.5 18C15.5 19.933 13.933 21.5 12 21.5C10.067 21.5 8.5 19.933 8.5 18" {...s} />
      <path
        d="M19.2311 18H4.76887C3.79195 18 3 17.208 3 16.2311C3 15.762 3.18636 15.3121 3.51809 14.9803L4.12132 14.3771C4.68393 13.8145 5 13.0514 5 12.2558V9.5C5 5.63401 8.13401 2.5 12 2.5C15.866 2.5 19 5.634 19 9.5V12.2558C19 13.0514 19.3161 13.8145 19.8787 14.3771L20.4819 14.9803C20.8136 15.3121 21 15.762 21 16.2311C21 17.208 20.208 18 19.2311 18Z"
        {...s}
      />
    </svg>
  );
}

// Hugeicons free (MIT): LockIcon
/** Tiny padlock used inside the round "locked" badge on nav icons. */
export function LockBadgeIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path
        d="M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12Z"
        stroke="currentColor"
        strokeWidth="3"
      />
      <path
        d="M12 13C13.1046 13 14 12.1046 14 11C14 9.89543 13.1046 9 12 9C10.8954 9 10 9.89543 10 11C10 12.1046 10.8954 13 12 13ZM12 13L12 16"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="3"
      />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Primary button + footer cards                                       */
/* ------------------------------------------------------------------ */

/** Original: pencil over a baseline ("Write"). */
export function PenIcon({ strokeWidth = 2.2, ...props }: IconProps) {
  const s = { stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth } as const;
  return (
    <svg {...base(props)}>
      <path
        d="M3.5 20.5L4.4 16.6L15 6C15.83 5.17 17.17 5.17 18 6C18.83 6.83 18.83 8.17 18 9L7.4 19.6L3.5 20.5Z"
        {...s}
      />
      <path d="M13 8L16 11" {...s} />
      <path d="M13.5 20.5H20.5" {...s} />
    </svg>
  );
}

/** Original: envelope ("Subscribe"). */
export function MailIcon({ strokeWidth = 2.2, ...props }: IconProps) {
  const s = { stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth } as const;
  return (
    <svg {...base(props)}>
      <path
        d="M2.5 11.5C2.5 8.2 2.5 6.55 3.52 5.53C4.55 4.5 6.2 4.5 9.5 4.5H14.5C17.8 4.5 19.45 4.5 20.48 5.53C21.5 6.55 21.5 8.2 21.5 11.5V12.5C21.5 15.8 21.5 17.45 20.48 18.47C19.45 19.5 17.8 19.5 14.5 19.5H9.5C6.2 19.5 4.55 19.5 3.52 18.47C2.5 17.45 2.5 15.8 2.5 12.5V11.5Z"
        {...s}
      />
      <path d="M7 9L10.4 11.7C11.35 12.45 12.65 12.45 13.6 11.7L17 9" {...s} />
    </svg>
  );
}

/** Original: feed waves + dot. */
export function RssIcon({ strokeWidth = 2.2, ...props }: IconProps) {
  const s = { stroke: "currentColor", strokeLinecap: "round", strokeWidth } as const;
  return (
    <svg {...base(props)}>
      <path d="M4.5 11.5C8.9183 11.5 12.5 15.0817 12.5 19.5" {...s} />
      <path d="M4.5 4.5C12.7843 4.5 19.5 11.2157 19.5 19.5" {...s} />
      <circle cx="5.6" cy="18.4" r="1.7" fill="currentColor" />
    </svg>
  );
}

/** Original: arrow out of a tray ("Share"). */
export function ShareIcon({ strokeWidth = 2.4, ...props }: IconProps) {
  const s = { stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth } as const;
  return (
    <svg {...base(props)}>
      <path d="M12 14.5V3.5M8.5 7L12 3.5L15.5 7" {...s} />
      <path d="M8 10H7.5C5.3 10 4.5 10.8 4.5 13V17C4.5 19.2 5.3 20 7.5 20H16.5C18.7 20 19.5 19.2 19.5 17V13C19.5 10.8 18.7 10 16.5 10H16" {...s} />
    </svg>
  );
}

/** Original: check mark. */
export function CheckIcon({ strokeWidth = 2.4, ...props }: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M5 13L9 17L19 7" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Mobile tab bar                                                      */
/* ------------------------------------------------------------------ */

type TabIconProps = SVGProps<SVGSVGElement> & { active?: boolean };

function tabBase({ active: _a, ...props }: TabIconProps) {
  void _a;
  return {
    viewBox: "0 0 24 24",
    "aria-hidden": true,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    ...props,
  } as const;
}

/** Original: rounded house with an arched door. Fills when active. */
export function TabHomeIcon(props: TabIconProps) {
  const d = "M4 10.3c0-.6.27-1.17.73-1.55l6-4.9a2 2 0 0 1 2.54 0l6 4.9c.46.38.73.95.73 1.55v8.2a2.5 2.5 0 0 1-2.5 2.5h-3.1v-3.9a2.4 2.4 0 0 0-4.8 0V21H6.5A2.5 2.5 0 0 1 4 18.5z";
  return (
    <svg {...tabBase(props)}>
      {props.active ? (
        <g fill="currentColor">
          <path d={d} />
        </g>
      ) : (
        <path d={d} />
      )}
    </svg>
  );
}

/** Original. */
export function TabArchiveIcon(props: TabIconProps) {
  return (
    <svg {...tabBase(props)}>
      <rect x="3" y="3.8" width="18" height="5.2" rx="1.6" />
      <path d="M4.6 9v8.6A2.4 2.4 0 0 0 7 20h10a2.4 2.4 0 0 0 2.4-2.4V9M10 12.8h4" />
    </svg>
  );
}

/** Original. */
export function TabTopicsIcon(props: TabIconProps) {
  return (
    <svg {...tabBase(props)}>
      <path d="M3.4 4.9v4.8c0 .6.2 1.1.7 1.6l8.1 8.1a2.2 2.2 0 0 0 3.1 0l4.4-4.4a2.2 2.2 0 0 0 0-3.1L11.6 3.8a2.2 2.2 0 0 0-1.6-.7H5.2a1.8 1.8 0 0 0-1.8 1.8z" />
      <circle cx="7.9" cy="7.6" r="1.5" />
    </svg>
  );
}

/** Original. Fills when active, like the Home tab. */
export function TabBookmarksIcon(props: TabIconProps) {
  const d = "M6 5.6A2.6 2.6 0 0 1 8.6 3h6.8A2.6 2.6 0 0 1 18 5.6v14.1a.8.8 0 0 1-1.25.66L12 17.1l-4.75 3.26A.8.8 0 0 1 6 19.7z";
  return (
    <svg {...tabBase(props)}>
      {props.active ? (
        <g fill="currentColor">
          <path d={d} />
        </g>
      ) : (
        <path d={d} />
      )}
    </svg>
  );
}

/** Original: person in a ring (author / about). */
export function TabProfileIcon(props: TabIconProps) {
  return (
    <svg {...tabBase(props)}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="9.7" r="3.3" />
      <path d="M6.3 18.1c1.3-1.9 3.3-3 5.7-3s4.4 1.1 5.7 3" />
    </svg>
  );
}
