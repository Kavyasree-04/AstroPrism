import {
  normalizeDegrees,
  zodiacIndex,
  ZODIAC_SIGNS,
  type TropicalPosition,
  type ZodiacSign,
} from "./ephemeris.mts";

export type WholeSignHouse = { number: number; cuspLongitudeDegrees: number; sign: ZodiacSign };
export type WholeSignPlacement = {
  body: TropicalPosition["body"];
  house: number;
  sign: ZodiacSign;
  longitudeDegrees: number;
};
export type WholeSignChart = {
  ascendantSign: ZodiacSign;
  houses: WholeSignHouse[];
  placements: WholeSignPlacement[];
};

/** House 1 begins at 0 degrees of the tropical sign containing the Ascendant. */
export function calculateWholeSignHouses(
  ascendantLongitudeDegrees: number,
  positions: readonly TropicalPosition[],
): WholeSignChart {
  if (!Number.isFinite(ascendantLongitudeDegrees)) {
    throw new TypeError("A finite Ascendant longitude is required.");
  }
  const ascendantIndex = zodiacIndex(ascendantLongitudeDegrees);
  const houses = Array.from({ length: 12 }, (_, index) => {
    const signIndex = (ascendantIndex + index) % 12;
    return { number: index + 1, cuspLongitudeDegrees: signIndex * 30, sign: ZODIAC_SIGNS[signIndex] };
  });
  const placements = positions.map((position) => {
    const house = ((zodiacIndex(position.longitudeDegrees) - ascendantIndex + 12) % 12) + 1;
    return {
      body: position.body,
      house,
      sign: position.sign,
      longitudeDegrees: normalizeDegrees(position.longitudeDegrees),
    };
  });
  return { ascendantSign: ZODIAC_SIGNS[ascendantIndex], houses, placements };
}
