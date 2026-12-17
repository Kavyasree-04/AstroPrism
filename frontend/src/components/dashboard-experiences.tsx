"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState, type ReactNode } from "react";
import { formatAppointmentRange } from "@/lib/appointments/format";
import {
  createAvailabilitySlot,
  cancelCustomerAppointment,
  removeAvailabilitySlot,
  requestAppointment,
  updateCustomerStatus,
  updateAppointmentStatus,
  type AppointmentActionState,
} from "@/app/actions/appointments";

type Slot = {
  id: string;
  starts_at: string;
  ends_at: string;
  is_available?: boolean;
  appointments?: { status: Appointment["status"] }[] | { status: Appointment["status"] } | null;
};
type Appointment = {
  id: string;
  status: "pending" | "confirmed" | "completed" | "cancelled";
  created_at: string;
  customer?: { full_name: string; email: string } | { full_name: string; email: string }[] | null;
  slot?: { starts_at: string; ends_at: string } | { starts_at: string; ends_at: string }[] | null;
  entitlement?: { entitlement_type: "introductory_consultation" | null } | { entitlement_type: "introductory_consultation" | null }[] | null;
};

export type CustomerSession = {
  id: string;
  status: "pending" | "confirmed" | "completed" | "cancelled";
  created_at: string;
  slot?: { starts_at: string; ends_at: string } | { starts_at: string; ends_at: string }[] | null;
};

const initialState: AppointmentActionState = { status: "idle", message: "" };


function firstRelation<T>(value: T | T[] | null | undefined): T | null {
  return Array.isArray(value) ? value[0] ?? null : value ?? null;
}

export function AppointmentStatusMessage({ appointment }: { appointment: CustomerSession | null }) {
  if (!appointment) {
    return <p className="dashboard-muted" role="status">Your introductory consultation is reserved, but no active appointment was found. Please contact support.</p>;
  }

  const slot = firstRelation(appointment.slot);
  const statusMessage = appointment.status === "confirmed"
    ? "Your appointment is confirmed."
    : "Your appointment request is awaiting admin confirmation.";

  return (
    <p className="dashboard-muted" role="status">
      {statusMessage}{" "}
      {slot
        ? <time dateTime={slot.starts_at}>{formatAppointmentRange(slot.starts_at, slot.ends_at)}</time>
        : "Appointment time details could not be loaded. Please refresh the dashboard."}
    </p>
  );
}

type CustomerSessionFilter = "all" | CustomerSession["status"];

const customerSessionFilters: { value: CustomerSessionFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

export function CustomerSessionsList({
  upcoming,
  previous,
  unavailable,
  loadError,
}: {
  upcoming: CustomerSession[];
  previous: CustomerSession[];
  unavailable: CustomerSession[];
  loadError: boolean;
}) {
  const [filter, setFilter] = useState<CustomerSessionFilter>("all");
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLocaleLowerCase("en-IN");
  const isFiltering = filter !== "all" || normalizedQuery.length > 0;

  function filterSessions(sessions: CustomerSession[]) {
    return sessions.filter((session) => {
      if (filter !== "all" && session.status !== filter) return false;
      if (!normalizedQuery) return true;
      const slot = firstRelation(session.slot);
      const searchable = [
        session.status,
        slot ? formatAppointmentRange(slot.starts_at, slot.ends_at) : "time unavailable",
      ].join(" ").toLocaleLowerCase("en-IN");
      return searchable.includes(normalizedQuery);
    });
  }

  const visibleUpcoming = filterSessions(upcoming);
  const visiblePrevious = filterSessions(previous);
  const visibleUnavailable = filterSessions(unavailable);

  function sessionRows(sessions: CustomerSession[], total: number, emptyMessage: string) {
    if (sessions.length === 0) {
      const message = isFiltering && total > 0
        ? "No sessions in this section match the selected filters."
        : emptyMessage;
      return <p className="dashboard-muted dashboard-empty-state" role="status">{message}</p>;
    }

    return (
      <ul className="dashboard-record-list">
        {sessions.map((session) => {
          const slot = firstRelation(session.slot);
          return (
            <li className="customer-session-row" key={session.id}>
              <div className="customer-session-time">
                {slot
                  ? <time dateTime={slot.starts_at}>{formatAppointmentRange(slot.starts_at, slot.ends_at)}</time>
                  : <span>Appointment time unavailable</span>}
              </div>
              <strong className={"appointment-status status-" + session.status} aria-label={"Appointment status: " + session.status}>{session.status}</strong>
              {(session.status === "pending" || session.status === "confirmed") && <CancelSessionForm appointmentId={session.id} />}
            </li>
          );
        })}
      </ul>
    );
  }

  function countLabel(visible: number, total: number) {
    return isFiltering ? visible + " of " + total + " shown" : total + " " + (total === 1 ? "session" : "sessions");
  }

  return (
    <div className="dashboard-session-groups">
      {loadError && <p className="account-alert" role="alert">Some session information could not be loaded. Please refresh and try again.</p>}
      <div className="customer-sessions-toolbar">
        <div className="customer-session-filters" role="group" aria-label="Filter sessions by status">
          {customerSessionFilters.map((item) => (
            <button
              key={item.value}
              className={"customer-session-filter" + (filter === item.value ? " is-active" : "")}
              type="button"
              aria-pressed={filter === item.value}
              onClick={() => setFilter(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <label className="customer-session-search">
          <span>Find a session</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
            placeholder="Date, time, or status"
          />
        </label>
      </div>
      <section className="dashboard-session-group" aria-labelledby="upcoming-sessions-title">
        <div className="dashboard-session-group-heading"><h3 id="upcoming-sessions-title">Upcoming Sessions</h3><span>{countLabel(visibleUpcoming.length, upcoming.length)}</span></div>
        {sessionRows(visibleUpcoming, upcoming.length, "No upcoming appointments yet.")}
      </section>
      <section className="dashboard-session-group" aria-labelledby="previous-sessions-title">
        <div className="dashboard-session-group-heading"><h3 id="previous-sessions-title">Previous Sessions</h3><span>{countLabel(visiblePrevious.length, previous.length)}</span></div>
        {sessionRows(visiblePrevious, previous.length, "Past, completed or cancelled appointments will appear here.")}
      </section>
      {unavailable.length > 0 && (
        <section className="dashboard-session-group" aria-labelledby="unavailable-sessions-title">
          <div className="dashboard-session-group-heading"><h3 id="unavailable-sessions-title">Time unavailable</h3><span>{countLabel(visibleUnavailable.length, unavailable.length)}</span></div>
          <p className="dashboard-muted">These appointment records are retained with their status, but a start time was not available so they cannot be placed chronologically.</p>
          {sessionRows(visibleUnavailable, unavailable.length, "No appointment records are missing time details.")}
        </section>
      )}
    </div>
  );
}

function CancelSessionForm({ appointmentId }: { appointmentId: string }) {
  const [state, action, pending] = useActionState(cancelCustomerAppointment, initialState);
  const router = useRouter();

  useEffect(() => {
    if (state.status !== "idle") router.refresh();
  }, [router, state.status]);

  return (
    <form action={action}>
      <input type="hidden" name="appointmentId" value={appointmentId} />
      <button className="text-link text-link-dark" type="submit" disabled={pending}>
        {pending ? "Cancelling…" : "Cancel appointment"}
      </button>
      {state.message && <span role={state.status === "error" ? "alert" : "status"}>{state.message}</span>}
    </form>
  );
}
type CustomerNavIcon = "dashboard" | "sessions" | "booking" | "horoscope" | "relationship" | "year" | "birth-chart" | "profile";

const customerDashboardLinks: { id: string; href: string; label: string; icon: CustomerNavIcon; section: "workspace" | "readings" | "account" }[] = [
  { id: "dashboard-overview", href: "#dashboard-overview", label: "Dashboard", icon: "dashboard", section: "workspace" },
  { id: "my-sessions", href: "#my-sessions", label: "My Sessions", icon: "sessions", section: "workspace" },
  { id: "appointment-booking", href: "#appointment-booking", label: "Appointment Booking", icon: "booking", section: "workspace" },
  { id: "horoscope", href: "/horoscope", label: "Horoscope", icon: "horoscope", section: "readings" },
  { id: "relationship-reading", href: "/services/relationship-reading", label: "Relationship Reading", icon: "relationship", section: "readings" },
  { id: "year-ahead", href: "/services/year-ahead", label: "Year Ahead Reading", icon: "year", section: "readings" },
  { id: "birth-chart", href: "/services/birth-chart", label: "Birth Chart", icon: "birth-chart", section: "readings" },
  { id: "dashboard-account", href: "#dashboard-account", label: "Profile & Account", icon: "profile", section: "account" },
];

function CustomerDashboardNavIcon({ icon }: { icon: CustomerNavIcon }) {
  const paths: Record<CustomerNavIcon, ReactNode> = {
    dashboard: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    sessions: <><path d="M6 3.75h9l4 4V20a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V5.75a2 2 0 0 1 2-2Z" /><path d="M14.5 4v4h4M8 12h8M8 16h8" /></>,
    booking: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2M8 2v2M16 2v2" /></>,
    horoscope: <><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.7 8.7 0 1 0 20.5 14.2Z" /><path d="m16.5 4 .7 1.8L19 6.5l-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8Z" /></>,
    relationship: <><path d="M20.8 8.8c0 5.1-8.8 11.1-8.8 11.1S3.2 13.9 3.2 8.8A4.3 4.3 0 0 1 12 7.1a4.3 4.3 0 0 1 8.8 1.7Z" /></>,
    year: <><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5v-13A2.5 2.5 0 0 1 6.5 3Z" /><path d="M8 7h8M8 11h6" /></>,
    "birth-chart": <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5.5" /><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4" /></>,
    profile: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20a7 7 0 0 1 14 0M4 4h2M18 4h2" /></>,
  };

  return <svg className="customer-dashboard-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[icon]}</svg>;
}

export function CustomerDashboardNavigation() {
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const sections = ["dashboard-overview", "my-sessions", "appointment-booking"]
      .map((id) => document.getElementById(id))
      .filter((section): section is HTMLElement => section !== null);
    if (!sections.length || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((left, right) => left.boundingClientRect.top - right.boundingClientRect.top);
      if (visible[0]) setActiveSection(visible[0].target.id);
    }, { rootMargin: "-100px 0px -65% 0px", threshold: [0, 0.1, 0.35] });

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  return (
    <nav className="customer-dashboard-sidebar-navigation" aria-label="Customer dashboard navigation">
      <button className="customer-dashboard-nav-toggle" type="button" aria-expanded={mobileMenuOpen} aria-controls="customer-dashboard-nav-links" onClick={() => setMobileMenuOpen((open) => !open)}>
        <span><i aria-hidden="true">â˜°</i> Navigation</span><span aria-hidden="true">{mobileMenuOpen ? "âˆ’" : "+"}</span>
      </button>
      <div className="customer-dashboard-nav-links" id="customer-dashboard-nav-links" data-open={mobileMenuOpen}>
        {(["workspace", "readings", "account"] as const).map((section) => (
          <div className="customer-dashboard-nav-group" key={section}>
            <p>{section === "workspace" ? "Workspace" : section === "readings" ? "Explore readings" : "Account"}</p>
            {customerDashboardLinks.filter((link) => link.section === section).map(({ id, href, label, icon }) => (
              <a
                className="customer-dashboard-nav-link"
                href={href}
                key={id}
                aria-current={activeSection === id ? (id === "dashboard-overview" ? "page" : "location") : undefined}
                onClick={() => setMobileMenuOpen(false)}
              >
                <CustomerDashboardNavIcon icon={icon} /><span>{label}</span>{activeSection === id && <i className="customer-dashboard-nav-active-mark" aria-hidden="true" />}
              </a>
            ))}
          </div>
        ))}
      </div>
    </nav>
  );
}

export function AdminDashboardNavigation() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  function closeMobileMenu() {
    setMobileMenuOpen(false);
  }

  return (
    <div className="admin-dashboard-navigation" data-open={mobileMenuOpen}>
      <button
        className="admin-dashboard-nav-toggle"
        type="button"
        aria-expanded={mobileMenuOpen}
        aria-controls="admin-dashboard-nav-links"
        onClick={() => setMobileMenuOpen((open) => !open)}
      >
        <span aria-hidden="true">â˜°</span> Navigation
      </button>
      <nav className="admin-dashboard-nav-links" id="admin-dashboard-nav-links" aria-label="Admin dashboard navigation">
        <p>Workspace</p>
        <a href="#admin-top" aria-current="page" onClick={closeMobileMenu}><span aria-hidden="true">âœ§</span> Overview</a>
        <a href="#admin-appointments" onClick={closeMobileMenu}><span aria-hidden="true">â—·</span> Appointments</a>
        <a href="#admin-customers" onClick={closeMobileMenu}><span aria-hidden="true">â™™</span> Customers</a>
        <a href="#admin-schedule" onClick={closeMobileMenu}><span aria-hidden="true">â–¦</span> Schedule</a>
        <p>AstroPrism</p>
        <Link href="/services" onClick={closeMobileMenu}><span aria-hidden="true">âœ³</span> Services</Link>
      </nav>
    </div>
  );
}

function ActionMessage({ state }: { state: AppointmentActionState }) {
  if (!state.message) return null;
  return (
    <p className={`dashboard-action-message dashboard-action-${state.status}`} role={state.status === "error" ? "alert" : "status"}>
      {state.message}
    </p>
  );
}

export function AppointmentRequestForm({
  slots,
  canBook = true,
  unavailableMessage = "These available times are shown for reference and cannot be selected with this account.",
}: {
  slots: Slot[];
  canBook?: boolean;
  unavailableMessage?: string;
}) {
  const [state, action, pending] = useActionState(requestAppointment, initialState);
  const [selectedSlotId, setSelectedSlotId] = useState("");
  const router = useRouter();
  const slotGroups = groupAppointmentSlotsByIstDate(slots);

  useEffect(() => {
    if (state.status === "idle") return;
    router.refresh();
  }, [router, state.status]);

  if (slots.length === 0) {
    return (
      <div className="dashboard-empty-state customer-slot-empty" role="status">
        {!canBook && <p>{unavailableMessage}</p>}
        <p>No selectable appointment slots are currently available. Please check again later.</p>
      </div>
    );
  }

  const slotCards = new Map(slots.map((slot) => [
    slot.id,
    <CustomerAppointmentSlot
      key={slot.id}
      slot={slot}
      selected={canBook && selectedSlotId === slot.id}
      canBook={canBook}
      onSelect={() => setSelectedSlotId(slot.id)}
    />,
  ]));

  if (!canBook) {
    return (
      <div className="customer-slot-preview">
        <p className="dashboard-muted" role="status">{unavailableMessage}</p>
        <CustomerAppointmentSlotGroups groups={slotGroups} slotCards={slotCards} />
      </div>
    );
  }

  return (
    <form className="dashboard-inline-form customer-slot-picker" action={action}>
      <fieldset className="customer-slot-fieldset" disabled={pending}>
        <legend>Available consultation times</legend>
        <p className="dashboard-muted customer-slot-help" id="appointment-slot-help">Choose one of the currently available times. Dates and times are shown in IST (Asia/Kolkata).</p>
        <div role="radiogroup" aria-describedby="appointment-slot-help">
          <CustomerAppointmentSlotGroups groups={slotGroups} slotCards={slotCards} />
        </div>
      </fieldset>
      <p className="dashboard-muted">Requests use your introductory session and remain pending until the astrologer confirms.</p>
      <ActionMessage state={state} />
      <button className="button button-dark" type="submit" disabled={pending || !slots.some((slot) => slot.id === selectedSlotId)}>
        {pending ? "Requesting..." : "Request appointment"}
      </button>
    </form>
  );
}

function groupAppointmentSlotsByIstDate(slots: Slot[]) {
  const dateKeyFormatter = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Kolkata",
  });
  const dateLabelFormatter = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
  const groups = new Map<string, { label: string; slots: Slot[] }>();

  for (const slot of slots) {
    const start = new Date(slot.starts_at);
    if (!Number.isFinite(start.getTime())) {
      const group = groups.get("unavailable") ?? { label: "Date unavailable", slots: [] };
      group.slots.push(slot);
      groups.set("unavailable", group);
      continue;
    }

    const parts = Object.fromEntries(dateKeyFormatter.formatToParts(start).map(({ type, value }) => [type, value]));
    const key = `${parts.year}-${parts.month}-${parts.day}`;
    const group = groups.get(key) ?? { label: dateLabelFormatter.format(start), slots: [] };
    group.slots.push(slot);
    groups.set(key, group);
  }

  return [...groups.entries()].map(([key, group]) => ({ key, ...group }));
}

function CustomerAppointmentSlotGroups({
  groups,
  slotCards,
}: {
  groups: { key: string; label: string; slots: Slot[] }[];
  slotCards: Map<string, ReactNode>;
}) {
  return (
    <div className="customer-slot-date-groups" aria-label="Appointment slots grouped by date">
      {groups.map((group) => (
        <section className="customer-slot-date-group" key={group.key} aria-label={`${group.label}, IST (Asia/Kolkata)`}>
          <h3>{group.label}<span>IST (Asia/Kolkata) · {group.slots.length} {group.slots.length === 1 ? "time" : "times"}</span></h3>
          <div className="customer-slot-grid">
            {group.slots.map((slot) => slotCards.get(slot.id))}
          </div>
        </section>
      ))}
    </div>
  );
}

function CustomerAppointmentSlot({
  slot,
  selected,
  canBook,
  onSelect,
}: {
  slot: Slot;
  selected: boolean;
  canBook: boolean;
  onSelect: () => void;
}) {
  const start = new Date(slot.starts_at);
  const end = new Date(slot.ends_at);
  const validDates = Number.isFinite(start.getTime()) && Number.isFinite(end.getTime());
  const dateLabel = validDates
    ? new Intl.DateTimeFormat("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      }).format(start)
    : "Date unavailable";
  const timeFormatter = new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
  const startTime = validDates ? timeFormatter.format(start) : "Time unavailable";
  const endTime = validDates ? timeFormatter.format(end) : "";
  const durationMinutes = validDates ? Math.round((end.getTime() - start.getTime()) / 60_000) : 0;
  const duration = durationMinutes === 30 || durationMinutes === 60
    ? `${durationMinutes} minutes`
    : durationMinutes > 0 ? `${durationMinutes} minutes` : "Duration unavailable";

  return (
    <label className="customer-slot-card" data-selected={selected} data-bookable={canBook}>
      <input
        type="radio"
        name="slotId"
        value={slot.id}
        checked={selected}
        onChange={onSelect}
        disabled={!canBook}
        required
        aria-label={`${dateLabel}, ${startTime} to ${endTime} IST, ${duration}${canBook ? "" : ", view only"}`}
      />
      <strong className="customer-slot-start">{startTime}</strong>
      <span className="customer-slot-details">Until {endTime} Â· {duration} Â· IST (Asia/Kolkata)</span>
      <span className="customer-slot-state">{selected ? "Selected" : canBook ? "Available" : "View only"}</span>
    </label>
  );
}

export function AvailabilitySlotForm() {
  const [state, action, pending] = useActionState(createAvailabilitySlot, initialState);
  const [startsAtUtc, setStartsAtUtc] = useState("");

  return (
    <form className="dashboard-inline-form" action={action}>
      <label htmlFor="starts-at-local">Add available appointment time</label>
      <input
        id="starts-at-local"
        name="startsAtLocal"
        type="datetime-local"
        required
        onChange={(event) => {
          const value = new Date(event.currentTarget.value);
          setStartsAtUtc(Number.isFinite(value.getTime()) ? value.toISOString() : "");
        }}
      />
      <input name="startsAtUtc" type="hidden" value={startsAtUtc} readOnly />
      <label htmlFor="appointment-duration">Appointment duration</label>
      <select id="appointment-duration" name="durationMinutes" defaultValue="30" required>
        <option value="30">30 minutes</option>
        <option value="60">60 minutes</option>
      </select>
      <p className="dashboard-muted">Enter the slot in your device&apos;s local time; appointment times display as IST (Asia/Kolkata). Overlapping slots are rejected.</p>
      <ActionMessage state={state} />
      <button className="button button-dark" type="submit" disabled={pending}>
        {pending ? "Adding time..." : "Add availability"}
      </button>
    </form>
  );
}

export function AdminAppointmentControls({ appointment }: { appointment: Appointment }) {
  const [state, action, pending] = useActionState(updateAppointmentStatus, initialState);
  const choices = appointment.status === "pending"
    ? ["confirmed", "cancelled"] as const
    : appointment.status === "confirmed"
      ? ["completed", "cancelled"] as const
      : [];

  return (
    <div className="admin-appointment-controls">
      {choices.map((status) => (
        <form key={status} action={action}>
          <input type="hidden" name="appointmentId" value={appointment.id} />
          <input type="hidden" name="status" value={status} />
          <button className="button button-outline" type="submit" disabled={pending}>
            {pending ? "Updating..." : status[0].toUpperCase() + status.slice(1)}
          </button>
        </form>
      ))}
      <ActionMessage state={state} />
    </div>
  );
}

export type AdminCustomerRecord = {
  id: string;
  full_name: string;
  email: string;
  account_status: "active" | "suspended";
  created_at: string;
  introductoryEntitlementStatus: "available" | "reserved" | "redeemed" | null;
};

type AdminCustomerFilter = "all" | AdminCustomerRecord["account_status"];

const adminCustomerFilters: { value: AdminCustomerFilter; label: string }[] = [
  { value: "all", label: "All accounts" },
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspended" },
];

export function AdminCustomerList({ customers, entitlementLoadError }: { customers: AdminCustomerRecord[]; entitlementLoadError: boolean }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<AdminCustomerFilter>("all");
  const normalizedQuery = query.trim().toLocaleLowerCase("en-IN");
  const visibleCustomers = customers.filter((customer) => {
    if (filter !== "all" && customer.account_status !== filter) return false;
    if (!normalizedQuery) return true;
    return [customer.full_name, customer.email, customer.account_status, customer.introductoryEntitlementStatus ?? "unavailable"]
      .join(" ")
      .toLocaleLowerCase("en-IN")
      .includes(normalizedQuery);
  });

  return (
    <div className="admin-customer-directory">
      <div className="admin-customer-toolbar">
        <label className="admin-customer-search">
          <span>Find a customer</span>
          <input type="search" value={query} onChange={(event) => setQuery(event.currentTarget.value)} placeholder="Name or email address" />
        </label>
        <div className="admin-customer-filters" role="group" aria-label="Filter customers by account status">
          {adminCustomerFilters.map((item) => (
            <button key={item.value} type="button" className={"admin-customer-filter" + (filter === item.value ? " is-active" : "")} aria-pressed={filter === item.value} onClick={() => setFilter(item.value)}>
              {item.label} <span>{item.value === "all" ? customers.length : customers.filter((customer) => customer.account_status === item.value).length}</span>
            </button>
          ))}
        </div>
      </div>
      <p className="admin-customer-result-count" role="status">Showing {visibleCustomers.length} of {customers.length} customer accounts</p>
      {visibleCustomers.length === 0 ? (
        <p className="dashboard-muted admin-appointment-empty" role="status">
          {customers.length === 0 ? "No customer profiles are available." : "No customer accounts match your search and selected status."}
        </p>
      ) : (
        <div className="admin-customer-list">
          {visibleCustomers.map((customer) => (
            <article className="admin-customer-row" key={customer.id}>
              <div>
                <h3>{customer.full_name}</h3>
                <p>{customer.email}</p>
                <p className={"appointment-status status-" + customer.account_status}>{customer.account_status}</p>
                <p className="admin-customer-entitlement"><span>Introductory session</span><strong data-entitlement={entitlementLoadError ? "unknown" : customer.introductoryEntitlementStatus ?? "unavailable"}>{entitlementLoadError ? "Unable to load" : customer.introductoryEntitlementStatus === "redeemed" ? "Used" : customer.introductoryEntitlementStatus ? customer.introductoryEntitlementStatus[0].toUpperCase() + customer.introductoryEntitlementStatus.slice(1) : "Unavailable"}</strong></p>
              </div>
              <div className="admin-customer-actions">
                <time dateTime={customer.created_at}>{"Joined " + new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(new Date(customer.created_at))}</time>
                <AdminCustomerStatusControl customerId={customer.id} status={customer.account_status} />
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
export function AdminCustomerStatusControl({ customerId, status }: { customerId: string; status: "active" | "suspended" }) {
  const [state, action, pending] = useActionState(updateCustomerStatus, initialState);
  const nextStatus = status === "active" ? "suspended" : "active";
  return (
    <div className="admin-appointment-controls">
      <form action={action}>
        <input type="hidden" name="customerId" value={customerId} />
        <input type="hidden" name="status" value={nextStatus} />
        <button className="button button-outline" type="submit" disabled={pending}>
          {pending ? "Updating..." : status === "active" ? "Suspend account" : "Reactivate account"}
        </button>
      </form>
      <ActionMessage state={state} />
    </div>
  );
}

export function AdminSlotList({ slots }: { slots: Slot[] }) {
  const [state, action, pending] = useActionState(removeAvailabilitySlot, initialState);
  const dateFormatter = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
  const dateKeyFormatter = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Kolkata" });
  const groups = new Map<string, { label: string; slots: Slot[] }>();
  for (const slot of slots) {
    const date = new Date(slot.starts_at);
    const validDate = Number.isFinite(date.getTime());
    const key = validDate ? dateKeyFormatter.format(date) : "unavailable";
    const group = groups.get(key) ?? { label: validDate ? dateFormatter.format(date) : "Date unavailable", slots: [] };
    group.slots.push(slot);
    groups.set(key, group);
  }
  return (
    <>
      {slots.length === 0 ? <p className="dashboard-muted">No future slots have been added.</p> : (
        <div className="admin-slot-date-groups">
          {[...groups.entries()].map(([key, group]) => (
            <section className="admin-slot-date-group" key={key} aria-label={`${group.label}, IST (Asia/Kolkata)`}>
              <h3>{group.label}</h3>
              <ul className="dashboard-record-list">
                {group.slots.map((slot) => {
                  const linkedAppointment = firstRelation(slot.appointments);
                  const duration = getAppointmentDuration(slot.starts_at, slot.ends_at);
                  const slotState = slot.is_available === true ? "available" : slot.is_available === false ? "booked" : "unknown";
                  return (
                    <li key={slot.id} className="admin-slot-row" data-slot-state={slotState}>
                      <div className="admin-slot-summary">
                        <strong>{formatAppointmentRange(slot.starts_at, slot.ends_at)}</strong>
                        <span>{duration} · <span className={`admin-slot-status status-${slotState}`}>{slotState === "available" ? "Available" : slotState === "booked" ? `Booked${linkedAppointment ? ` · ${linkedAppointment.status}` : ""}` : "Status unavailable"}</span></span>
                      </div>
                      {slotState === "available" && (
                        <form action={action}>
                          <input type="hidden" name="slotId" value={slot.id} />
                          <button className="text-action" type="submit" disabled={pending}>Remove</button>
                        </form>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
      <ActionMessage state={state} />
    </>
  );
}

type AppointmentFilter = "all" | Appointment["status"];
type AppointmentDateFilter = "all" | "today" | "week" | "upcoming";

const appointmentFilters: { value: AppointmentFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const appointmentDateFilters: { value: AppointmentDateFilter; label: string }[] = [
  { value: "all", label: "All dates" },
  { value: "today", label: "Today" },
  { value: "week", label: "This week" },
  { value: "upcoming", label: "All upcoming" },
];

function istDateKey(value: string | Date) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Kolkata" }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value: partValue }) => [type, partValue]));
  return `${values.year}-${values.month}-${values.day}`;
}

function istWeekRange(todayKey: string) {
  const [year, month, day] = todayKey.split("-").map(Number);
  const dayStart = Date.UTC(year, month - 1, day);
  const weekday = new Date(dayStart).getUTCDay();
  const mondayStart = dayStart - ((weekday + 6) % 7) * 86_400_000;
  const nextMonday = mondayStart + 7 * 86_400_000;
  return { start: new Date(mondayStart).toISOString().slice(0, 10), end: new Date(nextMonday).toISOString().slice(0, 10) };
}

function getAppointmentDuration(startsAt: string, endsAt: string) {
  const minutes = Math.round((Date.parse(endsAt) - Date.parse(startsAt)) / 60_000);
  return Number.isFinite(minutes) && minutes > 0 ? `${minutes} minute${minutes === 1 ? "" : "s"}` : "Duration unavailable";
}

function AdminAppointmentCard({ appointment }: { appointment: Appointment }) {
  const customer = firstRelation(appointment.customer);
  const slot = firstRelation(appointment.slot);
  return (
    <article className="admin-appointment-card">
      <div className="admin-appointment-details">
        <p className="admin-appointment-status"><span className={"appointment-status status-" + appointment.status}>{appointment.status}</span></p>
        <h3>{customer?.full_name ?? "Customer"}</h3>
        <p>{customer?.email ?? "Email unavailable"}</p>
        {firstRelation(appointment.entitlement) && <p className="admin-appointment-service">Service: Introductory consultation</p>}
        {slot && <>
          <p className="admin-appointment-time">{formatAppointmentRange(slot.starts_at, slot.ends_at)}</p>
          <p className="admin-appointment-duration">Duration: {getAppointmentDuration(slot.starts_at, slot.ends_at)}</p>
        </>}
      </div>
      <AdminAppointmentControls appointment={appointment} />
    </article>
  );
}

export function AdminPendingRequests({ appointments, loadError }: { appointments: Appointment[]; loadError: boolean }) {
  if (loadError) return <p className="dashboard-muted" role="alert">Pending appointment requests could not be loaded.</p>;
  const pendingAppointments = appointments.filter((appointment) => appointment.status === "pending");
  if (pendingAppointments.length === 0) return <p className="dashboard-muted admin-appointment-empty" role="status">There are no pending appointment requests.</p>;
  return <div className="admin-appointment-list" aria-live="polite">{pendingAppointments.map((appointment) => <AdminAppointmentCard key={appointment.id} appointment={appointment} />)}</div>;
}

export function AdminAppointmentList({ appointments, loadError, now }: { appointments: Appointment[]; loadError: boolean; now: string }) {
  const [filter, setFilter] = useState<AppointmentFilter>("all");
  const [dateFilter, setDateFilter] = useState<AppointmentDateFilter>("all");
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLocaleLowerCase("en-IN");
  const todayKey = istDateKey(now);
  const weekRange = todayKey ? istWeekRange(todayKey) : null;
  const dateFilteredAppointments = appointments.filter((appointment) => {
    const slot = firstRelation(appointment.slot);
    if (dateFilter === "all") return true;
    if (!slot) return false;
    const appointmentDateKey = istDateKey(slot.starts_at);
    if (!appointmentDateKey) return false;
    if (dateFilter === "today") return appointmentDateKey === todayKey;
    if (dateFilter === "week") return Boolean(weekRange && appointmentDateKey >= weekRange.start && appointmentDateKey < weekRange.end);
    return Date.parse(slot.starts_at) > Date.parse(now);
  });
  const filteredAppointments = dateFilteredAppointments.filter((appointment) => {
    const statusMatches = filter === "all" || appointment.status === filter;
    if (!statusMatches) return false;
    if (!normalizedQuery) return true;

    const customer = firstRelation(appointment.customer);
    const slot = firstRelation(appointment.slot);
    const searchable = [
      customer?.full_name,
      customer?.email,
      appointment.status,
      slot ? formatAppointmentRange(slot.starts_at, slot.ends_at) : "",
    ].filter(Boolean).join(" ").toLocaleLowerCase("en-IN");

    return searchable.includes(normalizedQuery);
  });

  if (loadError) return <p className="dashboard-muted" role="alert">Appointment requests could not be loaded. Refresh the page to try again.</p>;

  return (
    <>
      <div className="admin-appointment-toolbar">
        <div className="admin-appointment-filter-groups">
        <div className="admin-appointment-filters" role="group" aria-label="Filter appointments by date">
          {appointmentDateFilters.map((item) => (
            <button
              key={item.value}
              type="button"
              className={"admin-appointment-filter" + (dateFilter === item.value ? " is-active" : "")}
              aria-pressed={dateFilter === item.value}
              onClick={() => setDateFilter(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="admin-appointment-filters" role="group" aria-label="Filter appointments by status">
          {appointmentFilters.map((item) => {
            const count = item.value === "all"
              ? dateFilteredAppointments.length
              : dateFilteredAppointments.filter((appointment) => appointment.status === item.value).length;
            return (
              <button
                key={item.value}
                type="button"
                className={"admin-appointment-filter" + (filter === item.value ? " is-active" : "")}
                aria-pressed={filter === item.value}
                onClick={() => setFilter(item.value)}
              >
                {item.label} <span>{count}</span>
              </button>
            );
          })}
        </div>
        </div>
        <label className="admin-appointment-search">
          <span>Search appointments</span>
          <input type="search" value={query} onChange={(event) => setQuery(event.currentTarget.value)} placeholder="Name, email, date, or status" />
        </label>
      </div>
      {filteredAppointments.length === 0 ? (
        <p className="dashboard-muted admin-appointment-empty" role="status">
          {appointments.length === 0
            ? "No customer appointment requests yet."
            : normalizedQuery
              ? "No appointments match your search and selected filters."
              : dateFilter !== "all"
                ? "No appointments match the selected date and status filters."
                : "No appointments match this status."}
        </p>
      ) : (
        <div className="admin-appointment-list" aria-live="polite">
          {filteredAppointments.map((appointment) => <AdminAppointmentCard key={appointment.id} appointment={appointment} />)}
        </div>
      )}
    </>
  );
}

