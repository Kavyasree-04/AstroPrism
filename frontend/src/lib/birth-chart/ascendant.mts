import * as Astronomy from "astronomy-engine";
import { normalizeDegrees } from "./ephemeris.mts";

const DEGREES_PER_RADIAN = 180 / Math.PI;
const RADIANS_PER_DEGREE = Math.PI / 180;
const MAX_SUPPORTED_LATITUDE = 66.5;

function assertValidDate(date: Date): void {
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) {
    throw new TypeError("A valid UTC Date is required.");
  }
}

/** Extract true obliquity from Astronomy Engine's EQD-to-ECT rotation matrix. */
export function trueObliquityDegrees(date: Date): number {
  assertValidDate(date);
  const matrix = Astronomy.Rotation_EQD_ECT(date).rot;
  const obliquity = Math.atan2(matrix[2][1], matrix[1][1]) * DEGREES_PER_RADIAN;
  if (!Number.isFinite(obliquity) || obliquity <= 0 || obliquity >= 90) {
    throw new RangeError("Could not derive a valid true obliquity from the coordinate rotation.");
  }
  return obliquity;
}

function signedDegrees(angle: number): number {
  return ((angle + 540) % 360) - 180;
}

/**
 * Uses the Swiss Ephemeris documented RAMC/latitude/obliquity relation and
 * explicitly selects the eastern (rising) horizon branch. East longitude and
 * north latitude are positive. Absolute latitudes >=66.5 degrees are not yet
 * validated and are rejected.
 */
export function calculateAscendant(
  date: Date,
  latitudeDegrees: number,
  longitudeEastDegrees: number,
): number {
  assertValidDate(date);
  if (!Number.isFinite(latitudeDegrees) || latitudeDegrees < -90 || latitudeDegrees > 90) {
    throw new RangeError("Latitude must be between -90 and 90 degrees.");
  }
  if (Math.abs(latitudeDegrees) >= MAX_SUPPORTED_LATITUDE) {
    throw new RangeError("Ascendant calculation is not validated at latitudes of 66.5 degrees or higher.");
  }
  if (!Number.isFinite(longitudeEastDegrees) || longitudeEastDegrees < -180 || longitudeEastDegrees > 180) {
    throw new RangeError("Longitude must be between -180 and 180 degrees; east is positive.");
  }

  const obliquityDegrees = trueObliquityDegrees(date);
  const ramcDegrees = normalizeDegrees(Astronomy.SiderealTime(date) * 15 + longitudeEastDegrees);
  const latitude = latitudeDegrees * RADIANS_PER_DEGREE;
  const obliquity = obliquityDegrees * RADIANS_PER_DEGREE;
  const ramc = ramcDegrees * RADIANS_PER_DEGREE;

  const candidateDegrees = normalizeDegrees(
    Math.atan2(
      -Math.cos(ramc),
      Math.tan(latitude) * Math.sin(obliquity) + Math.sin(ramc) * Math.cos(obliquity),
    ) * DEGREES_PER_RADIAN,
  );
  const candidate = candidateDegrees * RADIANS_PER_DEGREE;
  const rightAscensionDegrees = normalizeDegrees(
    Math.atan2(Math.cos(obliquity) * Math.sin(candidate), Math.cos(candidate)) * DEGREES_PER_RADIAN,
  );
  const localHourAngle = signedDegrees(ramcDegrees - rightAscensionDegrees);

  // Both horizon intersections satisfy the tangent equation; the rising one
  // has negative local hour angle. The opposite solution is exactly 180 away.
  return localHourAngle < 0
    ? candidateDegrees
    : normalizeDegrees(candidateDegrees + 180);
}
