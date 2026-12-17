import assert from "node:assert/strict";
import { test } from "node:test";
import * as Astronomy from "astronomy-engine";
import { calculateAscendant, trueObliquityDegrees } from "./ascendant.mts";
import { calculateGeocentricEphemeris, tropicalPosition } from "./ephemeris.mts";
import { calculateWholeSignHouses } from "./whole-sign.mts";

function near(actual: number, expected: number, tolerance: number, label: string): void {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} != ${expected}`);
}

// Independent abridged IAU-1980 check: Meeus mean-obliquity polynomial plus
// the four dominant nutation-in-obliquity terms (angles in degrees).
function abridgedTrueObliquity(date: Date): number {
  const julianDate = date.getTime() / 86_400_000 + 2_440_587.5;
  const centuries = (julianDate - 2_451_545) / 36_525;
  const toRadians = Math.PI / 180;
  const omega = 125.04452 - 1934.136261 * centuries + 0.0020708 * centuries ** 2 + centuries ** 3 / 450_000;
  const sunMeanLongitude = 280.4665 + 36000.7698 * centuries;
  const moonMeanLongitude = 218.3165 + 481267.8813 * centuries;
  const meanObliquity = 23 + 26 / 60 + (
    21.448 - 46.8150 * centuries - 0.00059 * centuries ** 2 + 0.001813 * centuries ** 3
  ) / 3600;
  const nutationArcseconds =
    9.20 * Math.cos(omega * toRadians) +
    0.57 * Math.cos(2 * sunMeanLongitude * toRadians) +
    0.10 * Math.cos(2 * moonMeanLongitude * toRadians) -
    0.09 * Math.cos(2 * omega * toRadians);
  return meanObliquity + nutationArcseconds / 3600;
}

// A second solution path: solve the ecliptic/horizon plane intersection using
// Astronomy Engine's coordinate rotation matrices, then select its eastern root.
function geometricEasternAscendant(date: Date, latitude: number, longitude: number): number {
  const observer = new Astronomy.Observer(latitude, longitude, 0);
  const eclipticToEquatorial = Astronomy.Rotation_ECT_EQJ(date);
  const equatorialToHorizon = Astronomy.Rotation_EQJ_HOR(date, observer);
  const time = new Astronomy.AstroTime(date);
  const horizonVector = (longitudeDegrees: number) => {
    const angle = longitudeDegrees * Math.PI / 180;
    const ecliptic = new Astronomy.Vector(Math.cos(angle), Math.sin(angle), 0, time);
    const equatorial = Astronomy.RotateVector(eclipticToEquatorial, ecliptic);
    return Astronomy.RotateVector(equatorialToHorizon, equatorial);
  };
  const roots: number[] = [];
  let previousLongitude = 0;
  let previousAltitude = horizonVector(0).z;
  for (let longitudeDegrees = 1; longitudeDegrees <= 360; longitudeDegrees += 1) {
    const altitude = horizonVector(longitudeDegrees).z;
    if (previousAltitude * altitude <= 0) {
      let low = previousLongitude;
      let high = longitudeDegrees;
      const lowSign = Math.sign(previousAltitude);
      for (let iteration = 0; iteration < 45; iteration += 1) {
        const middle = (low + high) / 2;
        if (Math.sign(horizonVector(middle).z) === lowSign) low = middle;
        else high = middle;
      }
      const root = (low + high) / 2;
      if (horizonVector(root).y < 0) roots.push(root);
    }
    previousLongitude = longitudeDegrees;
    previousAltitude = altitude;
  }
  assert.equal(roots.length, 1, "expected one eastern ecliptic/horizon intersection");
  return roots[0];
}

test("true obliquity extraction uses the documented EQD-to-ECT matrix convention", () => {
  const date = new Date("2000-01-01T00:00:00.000Z");
  const matrix = Astronomy.Rotation_EQD_ECT(date).rot;
  const independentExtraction = Math.atan2(matrix[2][1], matrix[1][1]) * 180 / Math.PI;
  near(trueObliquityDegrees(date), independentExtraction, 1e-12, "matrix obliquity");
  near(trueObliquityDegrees(date), 23.4376839633, 1e-9, "J2000 obliquity regression");
  near(trueObliquityDegrees(date), abridgedTrueObliquity(date), 0.00002, "independent IAU-1980 obliquity");
});

test("Ascendant equation selects eastern horizon and agrees with vector geometry", () => {
  const fixtures = [
    { date: "2000-01-01T00:00:00.000Z", latitude: 51.4779, longitude: 0, expected: 187.029343927 },
    { date: "2000-01-01T00:00:00.000Z", latitude: 35.6762, longitude: 139.6917, expected: 315.059399440 },
    { date: "2000-01-01T12:00:00.000Z", latitude: 51.4779, longitude: 0, expected: 24.266132807 },
  ];
  for (const fixture of fixtures) {
    const date = new Date(fixture.date);
    const ascendant = calculateAscendant(date, fixture.latitude, fixture.longitude);
    const geometric = geometricEasternAscendant(date, fixture.latitude, fixture.longitude);
    near(ascendant, fixture.expected, 0.00001, "Ascendant regression");
    near(ascendant, geometric, 0.00001, "formula/geometric cross-check");
  }
});

test("Whole Sign houses start at the Ascendant sign and place planets by sign", () => {
  const date = new Date("2000-01-01T00:00:00.000Z");
  const ephemeris = calculateGeocentricEphemeris(date);
  const ascendant = calculateAscendant(date, 51.4779, 0);
  const chart = calculateWholeSignHouses(ascendant, ephemeris.positions);
  assert.equal(chart.ascendantSign, "Libra");
  assert.equal(chart.houses[0].cuspLongitudeDegrees, 180);
  assert.equal(chart.houses[0].sign, "Libra");
  assert.equal(chart.houses[11].sign, "Virgo");
  assert.equal(chart.placements.find((item) => item.body === "Sun")?.house, 4);
  assert.equal(chart.placements.find((item) => item.body === "Moon")?.house, 2);
  assert.equal(calculateWholeSignHouses(180, [tropicalPosition("Sun", 210)]).placements[0].house, 2);
});

test("Ascendant rejects high latitudes and invalid coordinates", () => {
  const date = new Date("2000-01-01T00:00:00.000Z");
  assert.throws(() => calculateAscendant(date, 66.5, 0), /not validated/);
  assert.throws(() => calculateAscendant(date, 91, 0), /Latitude/);
  assert.throws(() => calculateAscendant(date, 0, 181), /Longitude/);
});
