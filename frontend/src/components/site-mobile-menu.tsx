"use client";

import { useRef, type ReactNode } from "react";

export default function SiteMobileMenu({ children, ariaLabel }: { children: ReactNode; ariaLabel: string }) {
  const menu = useRef<HTMLDetailsElement>(null);

  return (
    <details className="mobile-menu" ref={menu}>
      <summary aria-label={ariaLabel} aria-controls="mobile-navigation">
        <span>Menu</span>
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="none"><path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
      </summary>
      <div className="mobile-menu-panel" id="mobile-navigation">
        <nav aria-label="Mobile navigation" onClick={() => { if (menu.current) menu.current.open = false; }}>{children}</nav>
      </div>
    </details>
  );
}
