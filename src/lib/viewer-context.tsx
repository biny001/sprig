"use client";
// Client-side viewer for the whole app. Mock: reads `?as=reader|author` (remembered in sessionStorage) after mount,
// so every route stays static. Until then `ready` is false (server render + first client render) and role-dependent
// UI shows a neutral skeleton instead of painting the guest UI first.
// Phase 2: the better-auth session hydrates this instead (same shape; `ready` flips once the session resolves).
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { roleOf, viewerFromParam, type Role, type Viewer } from "./viewer";

type ViewerState = {
  viewer: Viewer | null;
  role: Role;
  /** False until the viewer is resolved on the client. Role-dependent UI renders a skeleton meanwhile. */
  ready: boolean;
};

const ViewerContext = createContext<ViewerState>({ viewer: null, role: "guest", ready: false });

export function ViewerProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [state, setState] = useState<{ viewer: Viewer | null; ready: boolean }>({ viewer: null, ready: false });
  useEffect(() => {
    // Remember the preview role across client navigations (links don't carry ?as=).
    const param = new URLSearchParams(window.location.search).get("as");
    if (param !== null) {
      try { sessionStorage.setItem("sprig:as", param); } catch {}
    }
    let as = param;
    if (as === null) {
      try { as = sessionStorage.getItem("sprig:as"); } catch {}
    }
    const viewer = viewerFromParam(as);
    // viewerFromParam returns shared constants, so an unchanged role keeps the same state (no re-render).
    setState((s) => (s.ready && s.viewer === viewer ? s : { viewer, ready: true }));
  }, [pathname]);
  const value = useMemo(() => ({ viewer: state.viewer, role: roleOf(state.viewer), ready: state.ready }), [state]);
  return <ViewerContext.Provider value={value}>{children}</ViewerContext.Provider>;
}

/** Current viewer + role ("guest" | "reader" | "author") + `ready` (false until resolved; show a skeleton). */
export const useViewer = () => useContext(ViewerContext);
