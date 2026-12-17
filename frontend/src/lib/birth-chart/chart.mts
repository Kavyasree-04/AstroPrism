import { calculateAscendant } from "./ascendant.mts";
import {
  convertLocalBirthDateTimeToUtc,
  type LocalBirthDateTimeError,
} from "./local-time.mts";
import { calculateGeocentricEphemeris, ZODIAC_SIGNS, type ZodiacSign } from "./ephemeris.mts";
import { calculateWholeSignHouses } from "./whole-sign.mts";
import type { BirthplaceCity } from "./city-search.mts";

export type ZodiacPoint = {
  longitudeDegrees: number;
  sign: ZodiacSign;
  degreeInSign: number;
};

export type CalculatedBirthChart = {
  utcDate: Date;
  city: BirthplaceCity;
  ascendant: ZodiacPoint;
  ephemeris: ReturnType<typeof calculateGeocentricEphemeris>;
  houses: ReturnType<typeof calculateWholeSignHouses>;
};

export type BirthChartResult =
  | { ok: true; chart: CalculatedBirthChart }
  | {
      ok: false;
      stage: "date-time";
      error: LocalBirthDateTimeError;
      message: string;
    }
  | { ok: false; stage: "calculation"; message: string };

function zodiacPoint(longitude: number): ZodiacPoint {
  const longitudeDegrees = ((longitude % 360) + 360) % 360;
  const signIndex = Math.floor(longitudeDegrees / 30);
  return {
    longitudeDegrees,
    sign: ZODIAC_SIGNS[signIndex],
    degreeInSign: longitudeDegrees - signIndex * 30,
  };
}

/** Compose the existing local-time and astronomical modules for one selected city. */
export function calculateBirthChart(
  input: { date: string; time: string },
  city: BirthplaceCity,
): BirthChartResult {
  const converted = convertLocalBirthDateTimeToUtc({
    date: input.date,
    time: input.time,
    timeZone: city.timeZone,
  });
  if (!converted.ok) {
    return {
      ok: false,
      stage: "date-time",
      error: converted.error,
      message: converted.message,
    };
  }

  try {
    const ephemeris = calculateGeocentricEphemeris(converted.utcDate);
    const ascendantLongitude = calculateAscendant(
      converted.utcDate,
      city.latitude,
      city.longitude,
    );
    const ascendant = zodiacPoint(ascendantLongitude);
    const houses = calculateWholeSignHouses(ascendantLongitude, ephemeris.positions);

    return {
      ok: true,
      chart: {
        utcDate: converted.utcDate,
        city,
        ascendant,
        ephemeris,
        houses,
      },
    };
  } catch (error) {
    return {
      ok: false,
      stage: "calculation",
      message:
        error instanceof Error
          ? error.message
          : "The chart could not be calculated from these birth details.",
    };
  }
}
