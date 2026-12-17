import type { Metadata } from "next";
import { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import Link from "next/link";
import { AppointmentRequestForm, AppointmentStatusMessage, CustomerDashboardNavigation, CustomerSessionsList, type CustomerSession } from "@/components/dashboard-experiences";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { logoutAccount } from "@/app/actions/auth";
import { requireCustomerProfile } from "@/lib/authorization";
import { AuthError } from "@/lib/server/auth";
import { createCustomerOperationsService } from "@/lib/server/customer";
import { astrologyServices } from "@/data/services";
import { aboutReadings, guidanceAreas } from "@/data/about-readings";
import { formatAppointmentRange } from "@/lib/appointments/format";

const relationshipService = astrologyServices.find((service) => service.slug === "relationship-reading")!;
const yearAheadService = astrologyServices.find((service) => service.slug === "year-ahead")!;
const birthChartService = astrologyServices.find((service) => service.slug === "birth-chart")!;

const dashboardReadingCards = [
  {
    number: "01",
    title: "Horoscope",
    kind: "Interactive reflection tool",
    description: "Choose one of twelve signs for an evergreen reflection prompt. The date finder is a common-range estimate, not an exact birth-chart calculation.",
    href: "/horoscope",
    action: "Explore Horoscope",
  },
  {
    number: "02",
    title: relationshipService.title,
    kind: "Reflective consultation theme",
    description: relationshipService.cardDescription,
    href: "/services/relationship-reading",
    action: "Explore this reading",
  },
  {
    number: "03",
    title: yearAheadService.title,
    kind: "Reflective consultation theme",
    description: yearAheadService.cardDescription,
    href: "/services/year-ahead",
    action: "Explore this reading",
  },
  {
    number: "04",
    title: birthChartService.title,
    kind: "Browser-based calculator",
    description: "Calculate geocentric tropical planetary positions, the Ascendant, and Whole Sign houses using local birth details and an offline birthplace selection. Details stay in temporary browser memory.",
    href: "/services/birth-chart",
    action: "Calculate a birth chart",
  },
] as const;

export const instant = false;
export const metadata: Metadata = {
  title: "Customer dashboard | AstroPrism",
  description: "Manage your AstroPrism profile and consultation requests.",
};

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  // Authentication helpers validate session expiry against Date.now(). Keep all request-time auth work out of prerendering.
  await io();
  const access = await requireCustomerProfile();

  if ("profileError" in access) {
    return <DashboardNotice title="Customer profile is unavailable" detail="We could not verify your session or load your account. Please try again shortly." />;
  }
  if ("suspended" in access) {
    return <DashboardNotice title="Account temporarily paused" detail="This customer account has been suspended. Contact AstroPrism support if you think this is a mistake." showSignOut />;
  }

  const { profile } = access;
  // This future-slot filter must use the current request time, not a prerender timestamp.
  const availableAfter = new Date().toISOString();
  let accountSuspended = false;
  let dashboardData: {
    entitlement: { status: "available" | "reserved" | "redeemed" } | null;
    appointments: CustomerSession[];
    availableSlots: { id: string; starts_at: string; ends_at: string; is_available: boolean }[];
  } | null = null;
  try {
    dashboardData = await createCustomerOperationsService().getDashboard();
  } catch (error) {
    if (typeof error === "object" && error !== null && "digest" in error) throw error;
    if (error instanceof AuthError && error.status === 401) redirect("/login?next=/dashboard");
    if (error instanceof AuthError && error.status === 403) accountSuspended = true;
    dashboardData = null;
  }
  if (accountSuspended) {
    return <DashboardNotice title="Account temporarily paused" detail="This customer account is no longer active. Contact AstroPrism support if you think this is a mistake." showSignOut />;
  }
  const dataUnavailable = dashboardData === null;
  const entitlementResult = { data: dashboardData?.entitlement ?? null, error: dataUnavailable };
  const appointmentsResult = { data: dashboardData?.appointments ?? [], error: dataUnavailable };
  const slotsResult = { data: dashboardData?.availableSlots ?? [], error: dataUnavailable };
  const sessions = appointmentsResult.data;
  const slots = slotsResult.data;
  const activeAppointment = sessions.find((session) => session.status === "pending" || session.status === "confirmed") ?? null;
  const nowTimestamp = Date.parse(availableAfter);
  const upcomingSessions: CustomerSession[] = [];
  const previousSessions: CustomerSession[] = [];
  const unavailableSessions: CustomerSession[] = [];

  for (const session of sessions) {
    const slot = Array.isArray(session.slot) ? session.slot[0] ?? null : session.slot ?? null;
    if (!slot || !Number.isFinite(Date.parse(slot.starts_at))) {
      unavailableSessions.push(session);
      continue;
    }

    const startsAt = Date.parse(slot.starts_at);
    if ((session.status === "pending" || session.status === "confirmed") && startsAt > nowTimestamp) {
      upcomingSessions.push(session);
    } else {
      previousSessions.push(session);
    }
  }

  upcomingSessions.sort((left, right) => {
    const leftSlot = Array.isArray(left.slot) ? left.slot[0] : left.slot;
    const rightSlot = Array.isArray(right.slot) ? right.slot[0] : right.slot;
    return Date.parse(leftSlot?.starts_at ?? "") - Date.parse(rightSlot?.starts_at ?? "");
  });
  previousSessions.sort((left, right) => {
    const leftSlot = Array.isArray(left.slot) ? left.slot[0] : left.slot;
    const rightSlot = Array.isArray(right.slot) ? right.slot[0] : right.slot;
    return Date.parse(rightSlot?.starts_at ?? right.created_at) - Date.parse(leftSlot?.starts_at ?? left.created_at);
  });
  const nextAppointment = upcomingSessions[0] ?? null;
  const nextAppointmentSlot = nextAppointment
    ? Array.isArray(nextAppointment.slot) ? nextAppointment.slot[0] ?? null : nextAppointment.slot ?? null
    : null;

  return (
    <main className="site-page account-page customer-dashboard-page" id="dashboard-top">
      <div className="customer-dashboard-shell">
        <aside className="customer-dashboard-sidebar" aria-label="Customer account sidebar">
          <Link className="customer-dashboard-sidebar-brand" href="/dashboard" aria-label="AstroPrism dashboard">
            <span className="customer-dashboard-sidebar-mark" aria-hidden="true">âœ§</span>
            <span>astro<span>prism</span></span>
          </Link>
          <p className="customer-dashboard-sidebar-caption">Your private astrology space</p>
          <CustomerDashboardNavigation />
          <div className="customer-dashboard-sidebar-account" id="dashboard-account">
            <span className="customer-dashboard-sidebar-account-label">Signed in as</span>
            <strong>{profile.fullName}</strong>
            <span>{profile.email}</span>
          </div>
          <form className="customer-dashboard-sidebar-logout" action={logoutAccount}>
            <button type="submit"><span aria-hidden="true">&#8599;</span> Sign out</button>
          </form>
        </aside>

        <div className="customer-dashboard-main-column">
          <section className="account-hero customer-dashboard-hero">
            <div className="account-content customer-dashboard-content">
              <div className="account-heading dashboard-welcome">
                <div>
                  <p className="eyebrow eyebrow-light"><span /> Your AstroPrism space</p>
                  <h1>Welcome back,<br /><em>{profile.fullName}</em></h1>
                  <p>Make room for reflection, revisit your sessions, or choose a time for a consultation.</p>
                </div>
                <Link className="button button-gold" href="#appointment-booking">Request a consultation time <span aria-hidden="true">&#8595;</span></Link>
              </div>

              {(entitlementResult.error || appointmentsResult.error || slotsResult.error) && (
                <div className="account-alert" role="alert">Some account information could not be loaded. Please refresh and try again.</div>
              )}

              <section className="dashboard-overview customer-dashboard-overview" id="dashboard-overview" aria-labelledby="dashboard-overview-title">
                <div className="dashboard-overview-heading">
                  <div><p className="eyebrow eyebrow-light"><span /> Your account</p><h2 id="dashboard-overview-title">Your consultations</h2><p className="dashboard-overview-caption">The details below come from your current account and appointment records.</p></div>
                </div>
                <div className="dashboard-overview-grid">
                  <article className="account-panel dashboard-overview-card customer-upcoming-card" data-overview="appointment">
                    <div className="customer-upcoming-card-heading"><p className="eyebrow">Upcoming consultation</p><span aria-hidden="true">âœ§</span></div>
                    {appointmentsResult.error ? (
                      <p className="dashboard-muted">Appointment information could not be loaded.</p>
                    ) : nextAppointment && nextAppointmentSlot ? (
                      <>
                        <time className="dashboard-overview-time" dateTime={nextAppointmentSlot.starts_at}>
                          {formatAppointmentRange(nextAppointmentSlot.starts_at, nextAppointmentSlot.ends_at)}
                        </time>
                        <strong className={"appointment-status status-" + nextAppointment.status}>{nextAppointment.status}</strong>
                        <p className="customer-next-appointment-context" role="status">
                          {nextAppointment.status === "pending" ? "Awaiting administrator confirmation." : "Confirmed by AstroPrism."}
                        </p>
                      </>
                    ) : (
                      <p className="dashboard-muted">No upcoming pending or confirmed appointment is currently on your account.</p>
                    )}
                    <Link className="customer-upcoming-link" href="#appointment-booking">Go to appointment booking <span aria-hidden="true">&#8599;</span></Link>
                  </article>
                  <article className="account-panel dashboard-overview-card" data-overview="entitlement">
                    <p className="eyebrow">Free introductory consultation</p>
                    <strong className="dashboard-overview-value">
                      {entitlementResult.error
                        ? "Unavailable"
                        : entitlementResult.data?.status === "available"
                          ? "Available"
                          : entitlementResult.data?.status === "reserved"
                            ? "Reserved"
                            : entitlementResult.data?.status === "redeemed"
                              ? "Used"
                              : "Unavailable"}
                    </strong>
                    <p className="dashboard-muted">
                      {entitlementResult.error
                        ? "Entitlement status could not be loaded."
                        : entitlementResult.data?.status === "available"
                          ? "One introductory consultation is ready to request."
                          : entitlementResult.data?.status === "reserved"
                            ? "Your introductory session is reserved for an appointment."
                            : entitlementResult.data?.status === "redeemed"
                              ? "Your one-time introductory consultation has been used."
                          : "An introductory consultation entitlement is not available for this account."}
                    </p>
                  </article>
                  <article className="account-panel dashboard-overview-card" data-overview="sessions">
                    <p className="eyebrow">Total sessions</p>
                    <strong className="dashboard-overview-value">{appointmentsResult.error ? "Unavailable" : sessions.length}</strong>
                    <p className="dashboard-muted">{appointmentsResult.error ? "Session count could not be loaded." : "All appointment records, including completed and cancelled sessions."}</p>
                  </article>
                </div>
              </section>

              <section className="customer-booking-glance" aria-labelledby="booking-glance-title">
                <div className="customer-booking-glance-heading">
                  <div><p className="eyebrow"><span /> Your next steps</p><h2 id="booking-glance-title">A simple path to a consultation</h2></div>
                  <Link className="text-link text-link-dark" href="#appointment-booking">View booking options <span aria-hidden="true">↗</span></Link>
                </div>
                <div className="customer-booking-glance-grid">
                  <article><span className="booking-glance-number">01</span><div><strong>Introductory session</strong><p>{entitlementResult.error ? "Unavailable" : entitlementResult.data?.status === "available" ? "Available" : entitlementResult.data?.status === "reserved" ? "Reserved" : entitlementResult.data?.status === "redeemed" ? "Used" : "Unavailable"}</p></div></article>
                  <article><span className="booking-glance-number">02</span><div><strong>Available times</strong><p>{slotsResult.error ? "Availability unavailable" : `${slots.length} future ${slots.length === 1 ? "time" : "times"} currently listed`}</p></div></article>
                  <article><span className="booking-glance-number">03</span><div><strong>Your appointment</strong><p>{appointmentsResult.error ? "Status unavailable" : nextAppointment ? `${nextAppointment.status[0].toUpperCase()}${nextAppointment.status.slice(1)} · ${nextAppointmentSlot ? formatAppointmentRange(nextAppointmentSlot.starts_at, nextAppointmentSlot.ends_at) : "time unavailable"}` : "No upcoming request"}</p></div></article>
                </div>
                <p className="customer-booking-glance-note">A request remains pending until an administrator confirms it. Times are displayed in IST (Asia/Kolkata).</p>
              </section>
          <section className="account-panel dashboard-about-section customer-dashboard-about" id="about-our-readings" aria-labelledby="about-our-readings-title">
            <div className="account-section-heading">
              <div><p className="eyebrow eyebrow-light"><span /> A reflective practice</p><h2 id="about-our-readings-title">About Our Readings</h2></div>
            </div>
            <div className="dashboard-about-copy">
              <div>
                <p>{aboutReadings.approach}</p>
                <p>{aboutReadings.personalChoice}</p>
              </div>
              <blockquote>{aboutReadings.philosophy}</blockquote>
            </div>
            <p className="eyebrow dashboard-guidance-heading">Areas for reflection</p>
            <div className="dashboard-guidance-grid">
              {guidanceAreas.map((area) => (
                <article className="dashboard-guidance-card" key={area.number}>
                  <span>{area.number} / 03</span>
                  <h3>{area.title}</h3>
                  <p>{area.text}</p>
                </article>
              ))}
            </div>
            <p className="dashboard-reading-disclaimer">{aboutReadings.disclaimer}</p>
          </section>

          <section className="account-panel account-session-panel customer-sessions-panel" id="my-sessions">
            <div className="account-section-heading">
              <div><p className="eyebrow">Your requests</p><h2>My Sessions</h2></div>
            </div>
            <CustomerSessionsList upcoming={upcomingSessions} previous={previousSessions} unavailable={unavailableSessions} loadError={Boolean(appointmentsResult.error)} />
          </section>

          <section className="account-panel account-booking-panel customer-booking-panel" id="appointment-booking">
            <div className="account-section-heading"><div><p className="eyebrow">Choose a time</p><h2>Request an appointment</h2></div></div>
            {entitlementResult.error || appointmentsResult.error || slotsResult.error ? (
              <p className="dashboard-muted" role="alert">Booking information could not be loaded. Please refresh and try again.</p>
            ) : entitlementResult.data?.status === "available" ? (
              <AppointmentRequestForm slots={slots} />
            ) : entitlementResult.data?.status === "reserved" ? (
              <>
                <AppointmentStatusMessage appointment={activeAppointment} />
                <AppointmentRequestForm
                  slots={slots}
                  canBook={false}
                  unavailableMessage="Your introductory consultation is reserved. Available times are shown for reference and cannot be booked until that request is cancelled."
                />
              </>
            ) : entitlementResult.data?.status === "redeemed" ? (
              <>
                <p className="dashboard-muted" role="status">Your one-time introductory consultation has been used and completed.</p>
                <AppointmentRequestForm
                  slots={slots}
                  canBook={false}
                  unavailableMessage="Your introductory consultation has been used. Available times are shown for reference and cannot be booked with this entitlement."
                />
              </>
            ) : (
              <>
                <p className="dashboard-muted" role="status">An introductory consultation entitlement is not available for this account.</p>
                <AppointmentRequestForm
                  slots={slots}
                  canBook={false}
                  unavailableMessage="An introductory consultation entitlement is not available for this account, so these times cannot be booked."
                />
              </>
            )}
          </section>

          <section className="dashboard-reading-section" id="dashboard-readings" aria-labelledby="dashboard-readings-title">
            <div className="account-section-heading">
              <div><p className="eyebrow eyebrow-light"><span /> Explore your space</p><h2 id="dashboard-readings-title">Your readings</h2></div>
            </div>
            <div className="dashboard-reading-grid">
              {dashboardReadingCards.map((card) => (
                <article className="account-panel dashboard-reading-card customer-service-card" data-service={card.href.split("/").at(-1)} key={card.href}>
                  <div className="dashboard-reading-card-top"><span>{card.number} / READING</span><span aria-hidden="true">&#10022;</span></div>
                  <span className="dashboard-reading-category">{card.kind}</span>
                  <h3>{card.title}</h3>
                  <p>{card.description}</p>
                  <Link href={card.href}>{card.action} <span aria-hidden="true">&#8599;</span></Link>
                </article>
              ))}
            </div>
          </section>

          <p className="account-footnote customer-dashboard-footnote">Appointments are requests until the astrologer confirms them. Appointment times are displayed in IST (Asia/Kolkata).</p>
          <Link className="account-back-link" href="/services">Explore consultation services <span aria-hidden="true">&#8599;</span></Link>
            </div>
          </section>
        </div>
      </div>
      <SiteFooter variant="dashboard" />
    </main>
  );
}


function DashboardLoading() {
  return (
    <main className="site-page account-page customer-dashboard-page" id="dashboard-top">
      <SiteHeader variant="auth" />
      <section className="account-hero customer-dashboard-hero cosmic-surface">
        <div className="cosmic-surface-stars" aria-hidden="true" />
        <div className="account-content account-notice customer-dashboard-loading" aria-busy="true">
          <p className="eyebrow eyebrow-light"><span /> AstroPrism account</p>
          <h1>Loading your dashboard...</h1>
          <p>Checking your account details and preparing your sessions.</p>
          <div className="customer-dashboard-loading-grid" aria-hidden="true"><span /><span /><span /><span /></div>
        </div>
      </section>
      <SiteFooter variant="auth" />
    </main>
  );
}

function DashboardNotice({ title, detail, showSignOut = false }: { title: string; detail: string; showSignOut?: boolean }) {
  return (
    <main className="site-page account-page customer-dashboard-page" id="dashboard-top">
      <SiteHeader variant="auth" />
      <section className="account-hero customer-dashboard-hero cosmic-surface"><div className="cosmic-surface-stars" aria-hidden="true" /><div className="account-content account-notice"><p className="eyebrow eyebrow-light"><span /> AstroPrism account</p><h1>{title}</h1><p>{detail}</p>{showSignOut ? <form action={logoutAccount}><button className="button button-outline" type="submit">Sign out</button></form> : <Link className="button button-dark" href="/login">Go to login</Link>}</div></section>
      <SiteFooter variant="auth" />
    </main>
  );
}

