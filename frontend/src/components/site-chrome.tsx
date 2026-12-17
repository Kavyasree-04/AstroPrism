import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { getOptionalCurrentUser } from "@/lib/authorization";
import SiteMobileMenu from "@/components/site-mobile-menu";
import { PublicHeaderLinks, SectionAnchorLink } from "@/components/public-section-navigation";

type SiteVariant = "home" | "about" | "service" | "tools" | "faq" | "contact" | "horoscope" | "consultation" | "auth" | "dashboard" | "admin";
type NavigationRole = "public" | "customer" | "admin";

function PrismMark() {
  return (
    <svg aria-hidden="true" className="prism-mark" viewBox="0 0 40 40" fill="none">
      <path d="M20 2.8 36.5 12.5v15L20 37.2 3.5 27.5v-15L20 2.8Z" stroke="currentColor" strokeWidth="1.25" />
      <path d="m20 2.8 7.2 17.2L20 37.2l-7.2-17.2L20 2.8Z" fill="currentColor" opacity=".2" />
      <path d="M3.8 12.8h32.4M3.8 27.2h32.4M12.7 20h14.6" stroke="currentColor" opacity=".65" />
      <circle cx="20" cy="20" r="2" fill="#dfc68f" />
    </svg>
  );
}

function RoleLinks({ variant, role }: { variant: SiteVariant; role: Exclude<NavigationRole, "public"> }) {
  if (role === "admin") {
    return <>
      <Link className="nav-role-link" href="/admin" aria-current={variant === "admin" ? "page" : undefined}>Admin Dashboard</Link>
      <Link className="nav-role-link" href="/admin#admin-customers">Customer Accounts</Link>
      <Link className="nav-role-link" href="/admin#admin-schedule">Schedule</Link>
      <Link className="nav-role-link" href="/admin#admin-appointments">Appointments</Link>
    </>;
  }
  return <>
    <Link className="nav-role-link" href="/dashboard" aria-current={variant === "dashboard" ? "page" : undefined}>Dashboard</Link>
    <Link className="nav-role-link" href="/horoscope" aria-current={variant === "horoscope" ? "page" : undefined}>Horoscope</Link>
    <Link className="nav-role-link" href="/services" aria-current={variant === "service" ? "page" : undefined}>Services</Link>
  </>;
}

export function SiteHeader({ variant }: { variant: SiteVariant }) {
  return <Suspense fallback={<HeaderFrame variant={variant} role="public" />}><RoleAwareHeader variant={variant} /></Suspense>;
}

async function RoleAwareHeader({ variant }: { variant: SiteVariant }) {
  await io();
  let role: NavigationRole = "public";
  const user = await getOptionalCurrentUser();
  if (user?.accountStatus === "active") role = user.role;
  return <HeaderFrame variant={variant} role={role} />;
}

function HeaderFrame({ variant, role }: { variant: SiteVariant; role: NavigationRole }) {
  const navigation = role === "public" ? <PublicHeaderLinks /> : <RoleLinks variant={variant} role={role} />;
  return (
    <header className="site-header">
      {role === "public" ? (
        <Link className="brand" href="/#home" aria-label="AstroPrism home">
          <PrismMark />
          <span>astro<span className="brand-accent">prism</span></span>
        </Link>
      ) : (
        <Link className="brand" href="/" aria-label="AstroPrism home"><PrismMark /><span>astro<span className="brand-accent">prism</span></span></Link>
      )}
      <nav className={"main-nav" + (role === "public" ? " public-section-nav" : "")} aria-label={role === "public" ? "Public navigation" : "Main navigation"}>
        {navigation}
      </nav>
      <SiteMobileMenu ariaLabel="Toggle navigation menu">{navigation}</SiteMobileMenu>
    </header>
  );
}
export function SiteFooter({ variant }: { variant: SiteVariant }) {
  const top =
    variant === "home" ? "/" :
    variant === "about" ? "#about-top" :
    variant === "tools" ? "#tools-top" :
    variant === "faq" ? "#faq-top" :
    variant === "contact" ? "#contact-top" :
    variant === "horoscope" ? "#horoscope-top" :
    variant === "consultation" ? "#consultation-top" :
    variant === "auth" ? "#auth-top" :
    variant === "dashboard" ? "#dashboard-top" :
    variant === "admin" ? "#admin-top" :
    "#service-top";

  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-brand-block">
          <Link className="brand footer-brand" href="/">
            <PrismMark />
            <span>astro<span className="brand-accent">prism</span></span>
          </Link>
          <p>Read the sky. Keep your own counsel.</p>
        </div>
        <div className="footer-links">
          <span className="footer-label">Explore</span>
          <Link href="/services">Astrology readings</Link>
          <Link href="/about">Our approach</Link>
        </div>
        <div className="footer-contact">
          <span className="footer-label">A thoughtful next step</span>
          <p>Bring a question. Leave room for your own answers.</p>
          <Link href="/consultation">Start an enquiry <span aria-hidden="true">â†—</span></Link>
        </div>
      </div>
      <div className="footer-bottom">
        <span>Â© AstroPrism</span>
        <span>Astrology for reflection, not certainty.</span>
        {variant === "home" ? <SectionAnchorLink section="home" className="back-top">Back to top &#8593;</SectionAnchorLink> : <Link className="back-top" href={top}>Back to top &#8593;</Link>}
      </div>
    </footer>
  );
}






