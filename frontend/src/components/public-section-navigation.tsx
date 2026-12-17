import Link from "next/link";
import type { ReactNode } from "react";

export type PublicSection = "home" | "about" | "services" | "tools" | "faq" | "contact";

const sectionItems: { id: PublicSection; label: string }[] = [
  { id: "home", label: "Home" },
  { id: "about", label: "About" },
  { id: "services", label: "Services" },
  { id: "tools", label: "Tools" },
  { id: "faq", label: "FAQ" },
  { id: "contact", label: "Contact" },
];

export function PublicHeaderLinks() {
  return <>
    {sectionItems.map((item) => (
      <Link className="public-section-link" key={item.id} href={`/#${item.id}`}>
        {item.label}
      </Link>
    ))}
    <span className="main-nav-auth-actions">
      <Link className="nav-account-link" href="/login">Login</Link>
      <Link className="nav-account-link nav-signup-link" href="/register">Sign Up</Link>
    </span>
  </>;
}

export function SectionAnchorLink({ section, children, className }: { section: PublicSection; children: ReactNode; className?: string }) {
  return <Link className={className} href={`/#${section}`}>{children}</Link>;
}
