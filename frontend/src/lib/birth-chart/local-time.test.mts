import assert from "node:assert/strict";
import { test } from "node:test";
import { convertLocalBirthDateTimeToUtc } from "./local-time.mts";

test("converts a normal Indian local birth time using Asia/Kolkata", () => {
  const result = convertLocalBirthDateTimeToUtc({
    date: "1990-01-01",
    time: "09:15",
    timeZone: "Asia/Kolkata",
  });

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.utcISOString, "1990-01-01T03:45:00.000Z");
    assert.equal(result.utcDate.toISOString(), result.utcISOString);
  }
});

test("uses the historical IANA daylight-saving rule for New York in 2000", () => {
  const result = convertLocalBirthDateTimeToUtc({
    date: "2000-07-01",
    time: "12:00",
    timeZone: "America/New_York",
  });

  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.utcISOString, "2000-07-01T16:00:00.000Z");
});

test("uses a pre-1970 IANA daylight-saving rule for New York", () => {
  const result = convertLocalBirthDateTimeToUtc({
    date: "1965-07-01",
    time: "12:00",
    timeZone: "America/New_York",
  });

  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.utcISOString, "1965-07-01T16:00:00.000Z");
});

test("rejects a nonexistent local time during the spring-forward gap", () => {
  const result = convertLocalBirthDateTimeToUtc({
    date: "2024-03-10",
    time: "02:30",
    timeZone: "America/New_York",
  });

  assert.deepEqual(result, {
    ok: false,
    error: "nonexistent-time",
    message: "That local time did not occur because the clocks changed. Check the birth time.",
  });
});

test("rejects an ambiguous local time during the fall-back fold", () => {
  const result = convertLocalBirthDateTimeToUtc({
    date: "2024-11-03",
    time: "01:30",
    timeZone: "America/New_York",
  });

  assert.deepEqual(result, {
    ok: false,
    error: "ambiguous-time",
    message: "That local time occurred twice because the clocks changed. The exact occurrence is needed to calculate the chart.",
  });
});

test("rejects invalid calendar dates", () => {
  const result = convertLocalBirthDateTimeToUtc({
    date: "2024-02-30",
    time: "12:00",
    timeZone: "Asia/Kolkata",
  });

  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.error, "invalid-date");
});

test("rejects malformed or out-of-range times", () => {
  for (const time of ["24:00", "12:60", "1:30", "12:30:60"]) {
    const result = convertLocalBirthDateTimeToUtc({
      date: "2024-01-01",
      time,
      timeZone: "Asia/Kolkata",
    });

    assert.equal(result.ok, false, `${time} should be invalid`);
    if (!result.ok) assert.equal(result.error, "invalid-time");
  }
});

test("rejects unknown timezones and fixed numeric offsets", () => {
  for (const timeZone of ["Mars/Olympus", "+05:30"]) {
    const result = convertLocalBirthDateTimeToUtc({
      date: "2024-01-01",
      time: "12:00",
      timeZone,
    });

    assert.equal(result.ok, false, `${timeZone} should be invalid`);
    if (!result.ok) assert.equal(result.error, "invalid-time-zone");
  }
});
