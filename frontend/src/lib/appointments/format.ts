const APPOINTMENT_TIME_ZONE = "Asia/Kolkata";

export function formatAppointmentRange(startsAt: string, endsAt: string): string {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  const dateFormatter = new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: APPOINTMENT_TIME_ZONE,
  });
  const timeFormatter = new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: APPOINTMENT_TIME_ZONE,
  });
  const startDate = dateFormatter.format(start);
  const endDate = dateFormatter.format(end);
  const endDateLabel = endDate === startDate ? "" : endDate + ", ";

  return startDate + ", " + timeFormatter.format(start) + " \u2013 " + endDateLabel + timeFormatter.format(end) + " IST (Asia/Kolkata)";
}
