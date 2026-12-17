import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateBirthChart } from "./chart.mts";
import type { BirthplaceCity } from "./city-search.mts";

const mumbai: BirthplaceCity = {
  geonameId: 1275339,
  name: "Mumbai",
  asciiName: "Mumbai",
  countryCode: "IN",
  country: "India",
  regionCode: "16",
  region: "Maharashtra",
  latitude: 19.076,
  longitude: 72.8777,
  timeZone: "Asia/Kolkata",
};

test("composes UTC conversion, geocentric positions, Ascendant and Whole Sign houses", () => {
  const result = calculateBirthChart({ date: "2000-01-01", time: "09:15" }, mumbai);
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.chart.utcDate.toISOString(), "2000-01-01T03:45:00.000Z");
  assert.equal(result.chart.city.timeZone, "Asia/Kolkata");
  assert.equal(result.chart.ephemeris.positions.length, 10);
  assert.equal(result.chart.ephemeris.positions[0].body, "Sun");
  assert.equal(result.chart.ephemeris.positions[1].body, "Moon");
  assert.ok(result.chart.ascendant.longitudeDegrees >= 0 && result.chart.ascendant.longitudeDegrees < 360);
  assert.equal(result.chart.houses.houses.length, 12);
  assert.equal(result.chart.houses.placements.length, 10);
  assert.equal(result.chart.houses.ascendantSign, result.chart.ascendant.sign);
});

test("returns the existing clear daylight-saving gap validation", () => {
  const newYork: BirthplaceCity = {
    ...mumbai,
    name: "New York City",
    countryCode: "US",
    country: "United States",
    regionCode: "NY",
    region: "New York",
    latitude: 40.7128,
    longitude: -74.006,
    timeZone: "America/New_York",
  };
  const result = calculateBirthChart({ date: "2024-03-10", time: "02:30" }, newYork);
  assert.deepEqual(
    result.ok ? null : result.stage === "date-time" ? { stage: result.stage, error: result.error } : { stage: result.stage },
    { stage: "date-time", error: "nonexistent-time" },
  );
});
