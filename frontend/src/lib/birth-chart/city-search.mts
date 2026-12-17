export type BirthplaceCity = {
  geonameId: number;
  name: string;
  asciiName: string;
  countryCode: string;
  country: string;
  regionCode: string;
  region: string;
  latitude: number;
  longitude: number;
  timeZone: string;
};

export type BirthplaceSearchResult =
  | { status: "empty"; cities: [] }
  | { status: "no-results"; cities: [] }
  | { status: "results"; cities: BirthplaceCity[] }
  | { status: "error"; cities: []; message: string };

type IndexedCity = {
  city: BirthplaceCity;
  normalizedName: string;
  normalizedAsciiName: string;
};

type GeoNamesPayload = {
  fields?: unknown;
  places?: unknown;
};

const DATASET_PATH = "/data/birth-chart/geonames-cities1000.json";
const EXPECTED_FIELDS = [
  "geonameId",
  "name",
  "asciiName",
  "countryCode",
  "countryName",
  "admin1Code",
  "admin1Name",
  "latitude",
  "longitude",
  "timeZone",
];
const DEFAULT_RESULT_LIMIT = 20;
const MAX_RESULT_LIMIT = 50;
const LOAD_ERROR_MESSAGE = "The local city list could not be loaded. Please try again.";

async function loadLocalGeoNames(): Promise<unknown> {
  const response = await fetch(DATASET_PATH, { cache: "force-cache" });
  if (!response.ok) throw new Error("GeoNames dataset request failed.");
  return response.json();
}

function normalize(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("en")
    .trim();
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function createSearchIndex(payload: unknown): IndexedCity[] {
  if (typeof payload !== "object" || payload === null) {
    throw new Error("GeoNames dataset has an invalid shape.");
  }

  const dataset = payload as GeoNamesPayload;
  if (!Array.isArray(dataset.fields) || !Array.isArray(dataset.places)) {
    throw new Error("GeoNames dataset has an invalid schema.");
  }

  const fields = dataset.fields as unknown[];
  if (EXPECTED_FIELDS.some((field, position) => fields[position] !== field)) {
    throw new Error("GeoNames dataset fields do not match the expected schema.");
  }

  const index: IndexedCity[] = [];
  for (const row of dataset.places as unknown[]) {
    if (!Array.isArray(row) || row.length !== EXPECTED_FIELDS.length) continue;
    const [geonameId, name, asciiName, countryCode, country, regionCode, region, latitude, longitude, timeZone] = row;
    if (
      !isNumber(geonameId) ||
      !isString(name) ||
      !name ||
      !isString(asciiName) ||
      !isString(countryCode) ||
      !isString(country) ||
      !isString(regionCode) ||
      !isString(region) ||
      !isNumber(latitude) ||
      !isNumber(longitude) ||
      !isString(timeZone) ||
      !timeZone
    ) {
      continue;
    }

    const city: BirthplaceCity = {
      geonameId,
      name,
      asciiName,
      countryCode,
      country,
      regionCode,
      region,
      latitude,
      longitude,
      timeZone,
    };
    index.push({ city, normalizedName: normalize(name), normalizedAsciiName: normalize(asciiName) });
  }

  if (index.length === 0) throw new Error("GeoNames dataset contains no searchable places.");
  return index;
}

function resultLimit(value: number | undefined): number {
  if (!Number.isFinite(value)) return DEFAULT_RESULT_LIMIT;
  return Math.min(MAX_RESULT_LIMIT, Math.max(1, Math.floor(value as number)));
}

function matchScore(city: IndexedCity, query: string): number {
  if (city.normalizedName === query) return 0;
  if (city.normalizedAsciiName === query) return 1;
  if (city.normalizedName.startsWith(query)) return 2;
  if (city.normalizedAsciiName.startsWith(query)) return 3;
  if (city.normalizedName.includes(query)) return 4;
  if (city.normalizedAsciiName.includes(query)) return 5;
  return -1;
}

function compareMatches(
  left: { entry: IndexedCity; score: number },
  right: { entry: IndexedCity; score: number },
): number {
  if (left.score !== right.score) return left.score - right.score;
  const leftName = left.entry.normalizedName;
  const rightName = right.entry.normalizedName;
  if (leftName !== rightName) return leftName < rightName ? -1 : 1;
  const leftCountry = left.entry.city.country;
  const rightCountry = right.entry.city.country;
  return leftCountry === rightCountry ? 0 : leftCountry < rightCountry ? -1 : 1;
}

/**
 * Creates a cached, local-only GeoNames search. The loader runs at most once
 * after the first non-empty query; a failed load can be retried on next use.
 */
export function createBirthplaceCitySearch(loader: () => Promise<unknown> = loadLocalGeoNames) {
  let indexPromise: Promise<IndexedCity[]> | undefined;

  function getIndex(): Promise<IndexedCity[]> {
    if (!indexPromise) {
      indexPromise = loader()
        .then(createSearchIndex)
        .catch((error: unknown) => {
          indexPromise = undefined;
          throw error;
        });
    }
    return indexPromise;
  }

  return async function searchBirthplaceCities(
    searchText: string,
    options: { limit?: number } = {},
  ): Promise<BirthplaceSearchResult> {
    const query = normalize(searchText);
    if (!query) return { status: "empty", cities: [] };

    try {
      const index = await getIndex();
      const limit = resultLimit(options.limit);
      const matches: Array<{ entry: IndexedCity; score: number }> = [];

      for (const entry of index) {
        const score = matchScore(entry, query);
        if (score < 0) continue;

        const match = { entry, score };
        let low = 0;
        let high = matches.length;
        while (low < high) {
          const middle = (low + high) >>> 1;
          if (compareMatches(match, matches[middle]) < 0) high = middle;
          else low = middle + 1;
        }
        if (low < limit) {
          matches.splice(low, 0, match);
          if (matches.length > limit) matches.pop();
        } else if (matches.length < limit) {
          matches.push(match);
        }
      }

      if (matches.length === 0) return { status: "no-results", cities: [] };
      return { status: "results", cities: matches.map(({ entry }) => entry.city) };
    } catch {
      return { status: "error", cities: [], message: LOAD_ERROR_MESSAGE };
    }
  };
}

/** Search the bundled GeoNames data on demand; no request occurs at import. */
export const searchBirthplaceCities = createBirthplaceCitySearch();
