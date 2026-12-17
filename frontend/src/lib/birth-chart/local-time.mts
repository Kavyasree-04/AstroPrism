import { Temporal } from "@formatjs/temporal/standalone.js";

export type LocalBirthDateTimeInput = {
  date: string;
  time: string;
  timeZone: string;
};

export type LocalBirthDateTimeError =
  | "invalid-date"
  | "invalid-time"
  | "invalid-time-zone"
  | "nonexistent-time"
  | "ambiguous-time";

export type LocalBirthDateTimeResult =
  | {
      ok: true;
      utcDate: Date;
      utcISOString: string;
      localDateTime: string;
      timeZone: string;
    }
  | {
      ok: false;
      error: LocalBirthDateTimeError;
      message: string;
    };

const ERROR_MESSAGES: Record<LocalBirthDateTimeError, string> = {
  "invalid-date": "Enter a real birth date in YYYY-MM-DD format.",
  "invalid-time": "Enter a valid 24-hour birth time, such as 14:30.",
  "invalid-time-zone": "Choose a valid city with an IANA time zone.",
  "nonexistent-time": "That local time did not occur because the clocks changed. Check the birth time.",
  "ambiguous-time": "That local time occurred twice because the clocks changed. The exact occurrence is needed to calculate the chart.",
};

function failure(error: LocalBirthDateTimeError): LocalBirthDateTimeResult {
  return { ok: false, error, message: ERROR_MESSAGES[error] };
}

function isIanaLocationIdentifier(timeZone: string): boolean {
  // The place dataset supplies area/location identifiers. Reject numeric
  // offsets because those cannot represent historical timezone transitions.
  return timeZone === "UTC" || /^[A-Za-z0-9._+-]+(?:\/[A-Za-z0-9._+-]+)+$/.test(timeZone);
}

/**
 * Convert a wall-clock birth date/time in an IANA timezone to a UTC Date.
 * DST gaps and folds are reported instead of resolving to an arbitrary offset.
 */
export function convertLocalBirthDateTimeToUtc(
  input: LocalBirthDateTimeInput,
): LocalBirthDateTimeResult {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    return failure("invalid-date");
  }

  if (!/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(input.time)) {
    return failure("invalid-time");
  }

  if (!isIanaLocationIdentifier(input.timeZone)) {
    return failure("invalid-time-zone");
  }

  let localDateTime: ReturnType<typeof Temporal.PlainDateTime.from>;
  try {
    localDateTime = Temporal.PlainDateTime.from(`${input.date}T${input.time}`, {
      overflow: "reject",
    });
  } catch {
    return failure("invalid-date");
  }

  try {
    // Validate the zone separately so malformed identifiers are not reported
    // as DST gaps/folds when constructing the requested wall-clock time.
    Temporal.Instant.fromEpochMilliseconds(0).toZonedDateTimeISO(input.timeZone);
  } catch {
    return failure("invalid-time-zone");
  }

  const fields = {
    timeZone: input.timeZone,
    year: localDateTime.year,
    month: localDateTime.month,
    day: localDateTime.day,
    hour: localDateTime.hour,
    minute: localDateTime.minute,
    second: localDateTime.second,
  };

  try {
    const zonedDateTime = Temporal.ZonedDateTime.from(fields, {
      disambiguation: "reject",
      overflow: "reject",
    });
    const instant = zonedDateTime.toInstant();
    const utcDate = new Date(instant.epochMilliseconds);

    return {
      ok: true,
      utcDate,
      utcISOString: utcDate.toISOString(),
      localDateTime: localDateTime.toString(),
      timeZone: input.timeZone,
    };
  } catch {
    return classifyDiscontinuity(fields, localDateTime, input.timeZone);
  }
}

function classifyDiscontinuity(
  fields: {
    timeZone: string;
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
  },
  requested: ReturnType<typeof Temporal.PlainDateTime.from>,
  timeZone: string,
): LocalBirthDateTimeResult {
  try {
    const earlier = Temporal.ZonedDateTime.from(fields, { disambiguation: "earlier" });
    const later = Temporal.ZonedDateTime.from(fields, { disambiguation: "later" });
    const earlierMatches = earlier.toPlainDateTime().equals(requested);
    const laterMatches = later.toPlainDateTime().equals(requested);

    if (earlierMatches && laterMatches && !earlier.toInstant().equals(later.toInstant())) {
      return failure("ambiguous-time");
    }
    if (!earlierMatches && !laterMatches) {
      return failure("nonexistent-time");
    }
  } catch {
    // Fall through to the date/time validation message for unexpected data or
    // implementation errors. No instant is returned from this path.
  }

  // A valid instant should have been accepted with reject. If the timezone
  // data cannot classify the failure, do not guess at an offset.
  return failure(timeZone ? "invalid-time" : "invalid-time-zone");
}
