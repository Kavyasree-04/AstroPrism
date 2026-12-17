import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createBirthplaceCitySearch } from "./city-search.mts";

const dataPath = new URL("../../../public/data/birth-chart/geonames-cities1000.json", import.meta.url);
let loaderCalls = 0;
const searchCities = createBirthplaceCitySearch(async () => {
  loaderCalls += 1;
  return JSON.parse(readFileSync(dataPath, "utf8")) as unknown;
});

function findCity(
  result: Awaited<ReturnType<typeof searchCities>>,
  name: string,
  country?: string,
) {
  assert.equal(result.status, "results");
  if (result.status !== "results") throw new Error(`Expected results for ${name}.`);
  const city = result.cities.find((item) => item.name === name && (!country || item.country === country));
  assert.ok(city, `Expected to find ${name}${country ? `, ${country}` : ""}.`);
  return city;
}

test("empty and whitespace queries return immediately without loading the dataset", async () => {
  assert.deepEqual(await searchCities(""), { status: "empty", cities: [] });
  assert.deepEqual(await searchCities("   "), { status: "empty", cities: [] });
  assert.equal(loaderCalls, 0);
});

test("searches Hyderabad case-insensitively and returns chart location fields", async () => {
  const result = await searchCities("hYdErAbAd");
  const city = findCity(result, "Hyderabad", "India");

  assert.equal(city.countryCode, "IN");
  assert.ok(city.region.length > 0);
  assert.ok(Number.isFinite(city.latitude));
  assert.ok(Number.isFinite(city.longitude));
  assert.equal(city.timeZone, "Asia/Kolkata");
});

test("finds Mumbai and London by city name", async () => {
  const mumbai = findCity(await searchCities("Mumbai"), "Mumbai", "India");
  const london = findCity(await searchCities("London"), "London", "United Kingdom");
  assert.equal(mumbai.timeZone, "Asia/Kolkata");
  assert.equal(london.timeZone, "Europe/London");
});

test("matches a partial New York query and ASCII city names", async () => {
  const newYork = await searchCities("New Yo");
  assert.ok(newYork.status === "results" && newYork.cities.some((city) => city.name === "New York City"));

  const saoPedro = await searchCities("Sao Pedro da Quilemba");
  assert.ok(
    saoPedro.status === "results" &&
      saoPedro.cities.some((city) => city.asciiName === "Sao Pedro da Quilemba"),
  );
});

test("returns multiple records for a city name shared by places", async () => {
  const result = await searchCities("Springfield", { limit: 50 });
  assert.equal(result.status, "results");
  if (result.status !== "results") return;

  const springfields = result.cities.filter((city) => city.name === "Springfield");
  assert.ok(springfields.length > 1);
  assert.ok(springfields.every((city) => city.country && city.region));
});

test("returns a no-results state for unmatched city names", async () => {
  assert.deepEqual(await searchCities("zzqzxqnope"), { status: "no-results", cities: [] });
});

test("loads and parses the GeoNames dataset only once for repeated searches", async () => {
  await searchCities("Mumbai");
  await searchCities("London");
  await searchCities("New York");
  assert.equal(loaderCalls, 1);
});

test("caps results to the requested limit", async () => {
  const result = await searchCities("a", { limit: 5 });
  assert.equal(result.status, "results");
  if (result.status === "results") assert.equal(result.cities.length, 5);
});
