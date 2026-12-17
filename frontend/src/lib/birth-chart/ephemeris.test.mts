import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateGeocentricEphemeris } from "./ephemeris.mts";

// Fixed JPL Horizons DE441 fixture: CENTER=500@399 (geocenter),
// QUANTITIES=31 (apparent ecliptic longitude/latitude), 2000-01-01 00:00 UTC.
const jplLongitudeDegrees: Record<string, number> = {
  Sun: 279.8592049,
  Moon: 217.2933209,
  Mercury: 271.1117994,
  Venus: 240.9614017,
  Mars: 327.5754592,
  Jupiter: 25.2331086,
  Saturn: 40.4058374,
  Uranus: 314.7840519,
  Neptune: 303.1752432,
  Pluto: 251.4371500,
};

function signedAngularDifferenceDegrees(a: number, b: number): number {
  return ((a - b + 540) % 360) - 180;
}

test("J2000 midnight geocentric tropical longitudes are within 15 arcseconds of JPL Horizons", () => {
  const result = calculateGeocentricEphemeris(new Date("2000-01-01T00:00:00.000Z"));
  for (const position of result.positions) {
    const differenceArcseconds = signedAngularDifferenceDegrees(
      position.longitudeDegrees,
      jplLongitudeDegrees[position.body],
    ) * 3600;
    assert.ok(
      Math.abs(differenceArcseconds) <= 15,
      `${position.body}: ${differenceArcseconds.toFixed(3)} arcsec from JPL reference`,
    );
  }
  assert.equal(result.positions.length, 10);
});

test("J2000 Greenwich GAST rounds to the published ephemeris sidereal-time entry", () => {
  const { gastHours } = calculateGeocentricEphemeris(new Date("2000-01-01T00:00:00.000Z"));
  const totalSeconds = gastHours * 3600;
  const hour = Math.floor(totalSeconds / 3600);
  const minute = Math.floor((totalSeconds - hour * 3600) / 60);
  const second = totalSeconds - hour * 3600 - minute * 60;
  assert.equal(hour, 6);
  assert.equal(minute, 39);
  assert.ok(Math.abs(second - 51) < 1);
});
