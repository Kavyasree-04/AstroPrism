import * as Astronomy from "astronomy-engine";

export const ZODIAC_SIGNS = [
  "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
  "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces",
] as const;

export type ZodiacSign = (typeof ZODIAC_SIGNS)[number];

const PLANET_BODIES = [
  Astronomy.Body.Mercury,
  Astronomy.Body.Venus,
  Astronomy.Body.Mars,
  Astronomy.Body.Jupiter,
  Astronomy.Body.Saturn,
  Astronomy.Body.Uranus,
  Astronomy.Body.Neptune,
  Astronomy.Body.Pluto,
] as const;

export type ChartBody = "Sun" | "Moon" | (typeof PLANET_BODIES)[number];

export type TropicalPosition = {
  body: ChartBody;
  longitudeDegrees: number;
  sign: ZodiacSign;
  degreeInSign: number;
};

export type GeocentricEphemeris = {
  positions: TropicalPosition[];
  gastHours: number;
};

export function normalizeDegrees(value: number): number {
  return ((value % 360) + 360) % 360;
}

export function zodiacIndex(longitudeDegrees: number): number {
  return Math.floor(normalizeDegrees(longitudeDegrees) / 30);
}

export function tropicalPosition(body: ChartBody, longitude: number): TropicalPosition {
  const longitudeDegrees = normalizeDegrees(longitude);
  const signIndex = zodiacIndex(longitudeDegrees);
  return {
    body,
    longitudeDegrees,
    sign: ZODIAC_SIGNS[signIndex],
    degreeInSign: longitudeDegrees - signIndex * 30,
  };
}

function assertValidDate(date: Date): void {
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) {
    throw new TypeError("A valid UTC Date is required.");
  }
}

/** Calculates geocentric tropical longitudes in Astronomy Engine's ECT frame. */
export function calculateGeocentricEphemeris(date: Date): GeocentricEphemeris {
  assertValidDate(date);
  const positions: TropicalPosition[] = [
    tropicalPosition("Sun", Astronomy.SunPosition(date).elon),
    tropicalPosition("Moon", Astronomy.EclipticGeoMoon(date).lon),
    ...PLANET_BODIES.map((body) => {
      const vector = Astronomy.GeoVector(body, date, true);
      return tropicalPosition(body, Astronomy.Ecliptic(vector).elon);
    }),
  ];
  return { positions, gastHours: Astronomy.SiderealTime(date) };
}
