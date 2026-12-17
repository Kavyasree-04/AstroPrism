import type { Metadata } from "next";
import { Suspense } from "react";
import { io } from "next/cache";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AvailabilitySlotForm, AdminAppointmentList, AdminPendingRequests, AdminCustomerList, AdminSlotList, AdminDashboardNavigation } from "@/components/dashboard-experiences";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { logoutAccount } from "@/app/actions/auth";
import { requireAdminProfile } from "@/lib/authorization";
import { AuthError } from "@/lib/server/auth";
import { createAdminOperationsService } from "@/lib/server/admin";

export const instant = false;
export const metadata: Metadata = {
  title: "Admin dashboard | AstroPrism",
  description: "AstroPrism administrator tools for customers and appointments.",
};

export default function AdminPage() {
  return (
    <Suspense fallback={<AdminDashboardFallback />}>
      <AdminDashboardContent />
    </Suspense>
  );
}

async function AdminDashboardContent() {
  // The appointment window and confirmation count depend on the current request time.
  // Keep these reads out of the prerendered shell.
  await io();
  const access = await requireAdminProfile();
  if ("profileError" in access) return <AdminNotice detail="The admin profile could not be loaded. Please sign in again or try again shortly." />;

  const currentTime = new Date().toISOString();
  const currentTimestamp = Date.parse(currentTime);
  let accountInactive = false;
  let adminData: {
    customers: { id: string; email: string; full_name: string; account_status: "active" | "suspended"; created_at: string; introductoryEntitlementStatus: "available" | "reserved" | "redeemed" | null }[];
    appointments: { id: string; status: "pending" | "confirmed" | "completed" | "cancelled"; created_at: string; customer: { full_name: string; email: string }; slot: { starts_at: string; ends_at: string }; entitlement: { entitlement_type: "introductory_consultation" | null } | null }[];
    slots: { id: string; starts_at: string; ends_at: string; is_available: boolean; appointments: { status: "pending" | "confirmed" | "completed" | "cancelled" } | null }[];
  } | null = null;
  try {
    adminData = await createAdminOperationsService().getDashboard();
  } catch (error) {
    if (typeof error === "object" && error !== null && "digest" in error) throw error;
    if (error instanceof AuthError && error.status === 401) redirect("/login?next=/admin");
    if (error instanceof AuthError && error.status === 403) accountInactive = true;
    adminData = null;
  }
  if (accountInactive) return <AdminNotice detail="This administrator account is no longer active." />;
  const dataUnavailable = adminData === null;
  const customersResult = { error: dataUnavailable };
  const appointmentsResult = { error: dataUnavailable };
  const slotsResult = { error: dataUnavailable };
  const customers = adminData?.customers ?? [];
  const customerRecords = customers;
  const appointments = adminData?.appointments ?? [];
  const slots = adminData?.slots ?? [];
  const activeCustomerCount = customers.filter((customer) => customer.account_status === "active").length;
  const suspendedCustomerCount = customers.filter((customer) => customer.account_status === "suspended").length;
  const pendingCount = appointments.filter((appointment) => appointment.status === "pending").length;
  const completedCount = appointments.filter((appointment) => appointment.status === "completed").length;
  const upcomingConfirmedCount = appointments.filter((appointment) => {
    const slotValue = appointment.slot;
    const slot = Array.isArray(slotValue) ? slotValue[0] : slotValue;
    return appointment.status === "confirmed" && Boolean(slot?.starts_at) && Date.parse(slot.starts_at) > currentTimestamp;
  }).length;

  return (
    <main className="site-page account-page admin-dashboard-page" id="admin-top">
      <div className="admin-dashboard-shell">
        <aside className="admin-dashboard-sidebar" aria-label="Admin workspace">
          <Link className="admin-dashboard-brand" href="/admin" aria-label="AstroPrism admin overview">
            <span className="admin-dashboard-brand-mark" aria-hidden="true">âœ§</span>
            <span>astro<span>prism</span></span>
          </Link>
          <AdminDashboardNavigation />
          <div className="admin-dashboard-sidebar-account">
            <span>Administrator</span>
            <strong title={access.profile.email}>{access.profile.email}</strong>
            <form action={logoutAccount}><button type="submit"><span aria-hidden="true">â†—</span> Sign out</button></form>
          </div>
        </aside>

        <div className="admin-dashboard-main">
          <div className="admin-dashboard-content">
            <header className="admin-dashboard-welcome">
              <div><p className="eyebrow eyebrow-light"><span /> AstroPrism management</p><h1>Admin <em>dashboard</em></h1><p>Welcome back. Review appointments, customers and availability from one place.</p></div>
              <span className="admin-dashboard-date-label">ADMIN WORKSPACE</span>
            </header>
          {(customersResult.error || appointmentsResult.error || slotsResult.error) && <div className="account-alert" role="alert">Some admin data did not load. Please refresh and try again.</div>}

            <section className="admin-dashboard-overview" aria-labelledby="admin-overview-title">
              <div className="admin-dashboard-section-intro"><p className="eyebrow">A clear view of your workspace</p><h2 id="admin-overview-title">Overview</h2></div>
              <div className="admin-overview-grid" aria-label="Dashboard overview">
                <article className="account-panel admin-overview-card" data-stat="customers">
                  <span className="admin-stat-icon" aria-hidden="true">â™™</span><p className="eyebrow">Total customers</p>
                  <strong>{customersResult.error ? "Unavailable" : customers.length}</strong><small>{customersResult.error ? "Customer data could not be loaded" : "Customer profiles"}</small>
                </article>
                <article className="account-panel admin-overview-card" data-stat="active">
                  <span className="admin-stat-icon" aria-hidden="true">✦</span><p className="eyebrow">Active accounts</p>
                  <strong>{customersResult.error ? "Unavailable" : activeCustomerCount}</strong><small>{customersResult.error ? "Customer data could not be loaded" : "Able to access customer features"}</small>
                </article>
                <article className="account-panel admin-overview-card" data-stat="suspended">
                  <span className="admin-stat-icon" aria-hidden="true">◌</span><p className="eyebrow">Suspended accounts</p>
                  <strong>{customersResult.error ? "Unavailable" : suspendedCustomerCount}</strong><small>{customersResult.error ? "Customer data could not be loaded" : "Currently paused"}</small>
                </article>
                <article className="account-panel admin-overview-card" data-stat="pending">
                  <span className="admin-stat-icon" aria-hidden="true">â—·</span><p className="eyebrow">Pending requests</p>
                  <strong>{appointmentsResult.error ? "Unavailable" : pendingCount}</strong><small>{appointmentsResult.error ? "Appointment data could not be loaded" : "Awaiting review"}</small>
                </article>
                <article className="account-panel admin-overview-card" data-stat="confirmed">
                  <span className="admin-stat-icon" aria-hidden="true">âœ§</span><p className="eyebrow">Upcoming confirmed</p>
                  <strong>{appointmentsResult.error ? "Unavailable" : upcomingConfirmedCount}</strong><small>{appointmentsResult.error ? "Appointment data could not be loaded" : "Future appointments"}</small>
                </article>
                                <article className="account-panel admin-overview-card" data-stat="completed">
                  <span className="admin-stat-icon" aria-hidden="true">✓</span><p className="eyebrow">Completed appointments</p>
                  <strong>{appointmentsResult.error ? "Unavailable" : completedCount}</strong><small>{appointmentsResult.error ? "Appointment data could not be loaded" : "Recorded as completed"}</small>
                </article>
              </div>
            </section>

            <nav className="admin-section-nav" aria-label="Admin dashboard sections">
              <span>Jump to</span><a href="#admin-appointments">Appointments</a><a href="#admin-customers">Customer accounts</a><a href="#admin-schedule">Schedule</a>
            </nav>

            <section className="account-panel admin-section" id="admin-appointments">
              <div className="account-section-heading"><div><p className="eyebrow">Customer requests</p><h2>Appointments <span className="account-count">{appointmentsResult.error ? "Unavailable" : appointments.length}</span></h2><p className="admin-section-caption">Search by customer, email, status, or date. Appointment times are shown in IST (Asia/Kolkata).</p></div></div>
              <div className="admin-pending-section">
                <div className="admin-pending-heading">
                  <div><p className="eyebrow">Needs attention</p><h3>Pending requests <span className="account-count">{appointmentsResult.error ? "Unavailable" : pendingCount}</span></h3></div>
                  <a href="#admin-appointments">View all appointments</a>
                </div>
                <AdminPendingRequests appointments={appointments} loadError={Boolean(appointmentsResult.error)} />
              </div>
              <AdminAppointmentList appointments={appointments} loadError={Boolean(appointmentsResult.error)} now={currentTime} />
            </section>

            <section className="account-panel admin-section" id="admin-customers">
              <div className="account-section-heading"><div><p className="eyebrow">Customer accounts</p><h2>Customers <span className="account-count">{customersResult.error ? "Unavailable" : customers.length}</span></h2></div></div>
              {customersResult.error ? <p className="dashboard-muted" role="alert">Customer accounts could not be loaded.</p> : <AdminCustomerList customers={customerRecords} entitlementLoadError={false} />}
            </section>

            <section className="account-panel admin-section" id="admin-schedule">
              <div className="account-section-heading"><div><p className="eyebrow">Schedule</p><h2>Upcoming slots <span className="account-count">{slotsResult.error ? "Unavailable" : slots.length}</span></h2><p className="admin-section-caption">Available and booked future slots are grouped by date. All times are shown in IST (Asia/Kolkata).</p></div></div>
              <AvailabilitySlotForm />
              {slotsResult.error ? <p className="dashboard-muted" role="alert">Available slots could not be loaded.</p> : <AdminSlotList slots={slots} />}
            </section>
            <p className="account-footnote">This page checks your current database role on the server before each protected operation.</p>
          </div>
          <SiteFooter variant="admin" />
        </div>
      </div>
    </main>
  );
}

function AdminDashboardFallback() {
  return (
    <main className="site-page account-page admin-dashboard-page" id="admin-top">
      <div className="admin-dashboard-loading" role="status">Loading the admin workspaceâ€¦</div>
    </main>
  );
}

function AdminNotice({ detail }: { detail: string }) {
  return (
    <main className="site-page account-page" id="admin-top"><SiteHeader variant="admin" /><section className="account-hero cosmic-surface"><div className="cosmic-surface-stars" aria-hidden="true" /><div className="account-content account-notice"><p className="eyebrow eyebrow-light"><span /> Restricted area</p><h1>Admin setup required</h1><p>{detail}</p></div></section><SiteFooter variant="admin" /></main>
  );
}


