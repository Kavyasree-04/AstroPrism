"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  searchBirthplaceCities,
  type BirthplaceCity,
  type BirthplaceSearchResult,
} from "@/lib/birth-chart/city-search.mts";
import {
  calculateBirthChart,
  type BirthChartResult,
  type CalculatedBirthChart,
} from "@/lib/birth-chart/chart.mts";
import type { TropicalPosition } from "@/lib/birth-chart/ephemeris.mts";

const BODY_GLYPHS: Record<string, string> = {
  Sun: "☉", Moon: "☽", Mercury: "☿", Venus: "♀", Mars: "♂",
  Jupiter: "♃", Saturn: "♄", Uranus: "♅", Neptune: "♆", Pluto: "♇",
};

function pointOnWheel(longitudeDegrees: number, radius: number) {
  const angle = ((longitudeDegrees - 90) * Math.PI) / 180;
  return { x: 180 + Math.cos(angle) * radius, y: 180 + Math.sin(angle) * radius };
}

function cityLabel(city: BirthplaceCity): string {
  return [city.name, city.region, city.country].filter(Boolean).join(", ");
}

function formatPosition(position: { sign: string; degreeInSign: number }): string {
  const degrees = Math.floor(position.degreeInSign);
  const minutes = Math.floor((position.degreeInSign - degrees) * 60);
  return `${degrees}° ${String(minutes).padStart(2, "0")}′ ${position.sign}`;
}

function PositionCard({ position, house }: { position: TropicalPosition; house?: number }) {
  return (
    <article className="birth-chart-position-card">
      <span><i aria-hidden="true">{BODY_GLYPHS[position.body]}</i>{position.body}</span>
      <strong>{formatPosition(position)}</strong>
      <small>{position.longitudeDegrees.toFixed(4)}° ecliptic longitude</small>
      {house && <small>Whole Sign house {house}</small>}
    </article>
  );
}

function ChartWheel({ chart }: { chart: CalculatedBirthChart }) {
  const markers = chart.ephemeris.positions.map((position, index) => ({
    position,
    point: pointOnWheel(position.longitudeDegrees, 62 + (index % 3) * 14),
    stem: pointOnWheel(position.longitudeDegrees, 54),
  }));
  const ascendant = pointOnWheel(chart.ascendant.longitudeDegrees, 164);
  const ascendantStem = pointOnWheel(chart.ascendant.longitudeDegrees, 51);

  return (
    <div className="birth-chart-wheel-panel">
      <div className="birth-chart-wheel-copy">
        <p className="eyebrow"><span /> Chart overview</p>
        <h3>Birth chart wheel</h3>
        <p>A schematic view of the calculated tropical longitudes and Whole Sign houses shown below.</p>
        <ul>
          <li><span className="wheel-legend-sign" aria-hidden="true" /> Zodiac signs around the outer ring</li>
          <li><span className="wheel-legend-house" aria-hidden="true" /> Whole Sign house divisions</li>
          <li><span className="wheel-legend-asc" aria-hidden="true" /> Ascendant marker</li>
        </ul>
      </div>
      <svg className="birth-chart-wheel" viewBox="0 0 360 360" role="img" aria-labelledby="birth-chart-wheel-title birth-chart-wheel-description">
        <title id="birth-chart-wheel-title">Tropical birth chart wheel</title>
        <desc id="birth-chart-wheel-description">The wheel plots the existing calculated planetary longitudes, the Ascendant and twelve Whole Sign houses. It does not perform an additional calculation.</desc>
        <circle cx="180" cy="180" r="151" className="wheel-outer-ring" />
        <circle cx="180" cy="180" r="115" className="wheel-zodiac-ring" />
        <circle cx="180" cy="180" r="51" className="wheel-inner-ring" />
        {chart.houses.houses.map((house) => {
          const inner = pointOnWheel(house.cuspLongitudeDegrees, 51);
          const boundary = pointOnWheel(house.cuspLongitudeDegrees, 115);
          const outer = pointOnWheel(house.cuspLongitudeDegrees, 151);
          const houseLabel = pointOnWheel(house.cuspLongitudeDegrees + 15, 96);
          const signLabel = pointOnWheel(house.cuspLongitudeDegrees + 15, 132);
          return (
            <g key={house.number}>
              <line x1={inner.x} y1={inner.y} x2={boundary.x} y2={boundary.y} className="wheel-house-line" />
              <line x1={boundary.x} y1={boundary.y} x2={outer.x} y2={outer.y} className="wheel-sign-tick" />
              <text x={houseLabel.x} y={houseLabel.y} className="wheel-house-label" textAnchor="middle" dominantBaseline="central">{house.number}</text>
              <text x={signLabel.x} y={signLabel.y} className="wheel-sign-label" textAnchor="middle" dominantBaseline="central"><title>{house.sign}</title>{house.sign.slice(0, 3)}</text>
            </g>
          );
        })}
        <line x1="180" y1="180" x2={ascendantStem.x} y2={ascendantStem.y} className="wheel-asc-line" />
        {markers.map(({ position, point, stem }) => (
          <g key={position.body}>
            <line x1={stem.x} y1={stem.y} x2={point.x} y2={point.y} className="wheel-planet-stem" />
            <circle cx={point.x} cy={point.y} r="10" className="wheel-planet-dot" />
            <text x={point.x} y={point.y + .5} className="wheel-planet-glyph" textAnchor="middle" dominantBaseline="central"><title>{`${position.body}: ${formatPosition(position)}`}</title>{BODY_GLYPHS[position.body]}</text>
          </g>
        ))}
        <line x1={ascendantStem.x} y1={ascendantStem.y} x2={ascendant.x} y2={ascendant.y} className="wheel-asc-marker" />
        <text x={ascendant.x} y={ascendant.y} className="wheel-asc-label" textAnchor="middle" dominantBaseline="central"><title>{`Ascendant: ${formatPosition(chart.ascendant)}`}</title>ASC</text>
      </svg>
    </div>
  );
}

function ChartResults({ chart, name }: { chart: CalculatedBirthChart; name: string }) {
  const sun = chart.ephemeris.positions.find((position) => position.body === "Sun");
  const moon = chart.ephemeris.positions.find((position) => position.body === "Moon");
  return (
    <section className="birth-chart-results" aria-labelledby="birth-chart-results-title" aria-live="polite">
      <div className="birth-chart-results-heading">
        <p className="eyebrow"><span /> Your calculated chart</p>
        <h2 id="birth-chart-results-title">{name ? `A chart for ${name}` : "Your birth chart"}</h2>
        <p>Calculated for {cityLabel(chart.city)} · {chart.city.timeZone}</p>
        <p className="birth-chart-utc">Birth moment in UTC: <time dateTime={chart.utcDate.toISOString()}>{chart.utcDate.toISOString().replace("T", " ").replace(".000Z", " UTC")}</time></p>
        <div className="birth-chart-method-labels">
          <span>Tropical zodiac</span><span>Whole Sign houses</span><span>Geocentric positions</span>
        </div>
      <div className="birth-chart-highlights" aria-label="Chart highlights">
        {sun && <article><span>Sun</span><strong>{formatPosition(sun)}</strong></article>}
        {moon && <article><span>Moon</span><strong>{formatPosition(moon)}</strong></article>}
        <article><span>Ascendant</span><strong>{formatPosition(chart.ascendant)}</strong></article>
      </div>
      </div>

      <ChartWheel chart={chart} />

      <div className="birth-chart-section-heading"><h3>Planetary placements</h3><p>Tropical sign, ecliptic longitude and Whole Sign house when available.</p></div>
      <div className="birth-chart-position-grid">
        <article className="birth-chart-position-card birth-chart-ascendant-card">
          <span><i aria-hidden="true">ASC</i>Ascendant</span>
          <strong>{formatPosition(chart.ascendant)}</strong>
          <small>{chart.ascendant.longitudeDegrees.toFixed(4)}° ecliptic longitude</small>
          <small>Rising sign: {chart.ascendant.sign}</small>
        </article>
        {chart.ephemeris.positions.map((position) => (
          <PositionCard key={position.body} position={position} house={chart.houses.placements.find((placement) => placement.body === position.body)?.house} />
        ))}
      </div>

      <div className="birth-chart-section-heading birth-chart-house-heading"><h3>Whole Sign houses</h3><p>Each house spans one complete zodiac sign, beginning with the Ascendant sign.</p></div>
      <div className="birth-chart-house-grid">
        {chart.houses.houses.map((house) => {
          const occupants = chart.houses.placements.filter((placement) => placement.house === house.number);
          return (
            <article className="birth-chart-house-card" key={house.number}>
              <span>House {String(house.number).padStart(2, "0")}</span>
              <strong>{house.sign}</strong>
              <small>0° {house.sign} cusp</small>
              <p>{occupants.length ? occupants.map((item) => item.body).join(" · ") : "No listed planets"}</p>
            </article>
          );
        })}
      </div>
      <p className="birth-chart-limit-note">Astrology is a symbolic practice for reflection, not a scientific prediction or a substitute for professional advice. Historical civil-time records and astronomical results have known validation limits. The wheel visualizes these same calculated values; it does not add a separate calculation or validation.</p>
    </section>
  );
}

export default function BirthChartCalculator() {
  const [cityText, setCityText] = useState("");
  const [fullName, setFullName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [birthTime, setBirthTime] = useState("");
  const [selectedCity, setSelectedCity] = useState<BirthplaceCity | null>(null);
  const [searchState, setSearchState] = useState<BirthplaceSearchResult>({ status: "empty", cities: [] });
  const [chartResult, setChartResult] = useState<BirthChartResult | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [chartName, setChartName] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const [invalidField, setInvalidField] = useState<"date" | "time" | "city" | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);

  useEffect(() => {
    if (!cityText.trim() || selectedCity) return;
    let active = true;
    const timer = window.setTimeout(() => {
      setSearchState({ status: "empty", cities: [] });
      setIsSearching(true);
      void searchBirthplaceCities(cityText).then((result) => {
        if (active) {
          setSearchState(result);
          setIsSearching(false);
        }
      });
    }, 220);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [cityText, selectedCity]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isCalculating) return;
    setFormMessage("");
    setInvalidField(null);
    setChartResult(null);
    const name = fullName.trim();
    const date = birthDate;
    const time = birthTime;

    if (!date) {
      setFormMessage("Enter your date of birth to calculate your chart.");
      setInvalidField("date");
      return;
    }
    if (!time) {
      setFormMessage("Enter your local birth time. The Ascendant and houses depend on it.");
      setInvalidField("time");
      return;
    }
    if (!selectedCity) {
      setFormMessage("Choose your birthplace from the offline city suggestions before calculating.");
      setInvalidField("city");
      return;
    }

    setChartName(name);
    setIsCalculating(true);
    window.requestAnimationFrame(() => {
      try {
        const result = calculateBirthChart({ date, time }, selectedCity);
        setChartResult(result);
        if (!result.ok) {
          setFormMessage(result.message);
          if (result.stage === "date-time") {
            setInvalidField(result.error === "invalid-date" ? "date" : result.error === "invalid-time-zone" ? "city" : "time");
          }
        }
      } catch {
        setChartResult({ ok: false, stage: "calculation", message: "The chart could not be calculated from these details. Please check them and try again." });
        setFormMessage("The chart could not be calculated from these details. Please check them and try again.");
      } finally {
        setIsCalculating(false);
      }
    });
  }

  function handleCityInput(value: string) {
    setCityText(value);
    setIsSearching(false);
    setSearchState({ status: "empty", cities: [] });
    setSelectedCity(null);
    setChartResult(null);
    setChartName("");
    setFormMessage("");
    setInvalidField(null);
  }

  function selectCity(city: BirthplaceCity) {
    setSelectedCity(city);
    setCityText(cityLabel(city));
    setSearchState({ status: "empty", cities: [] });
    setChartResult(null);
    setChartName("");
    setFormMessage("");
    setInvalidField(null);
  }

  return (
    <section className="birth-chart-calculator section-wrap" aria-labelledby="birth-chart-calculator-title">
      <div className="birth-chart-intro">
        <p className="eyebrow"><span /> An offline chart tool</p>
        <h2 id="birth-chart-calculator-title">Your sky, at the<br /><em>moment you arrived.</em></h2>
        <p>Enter the birth date and local time, then choose a birthplace from the offline city list. Calculations run in this browser and use a tropical zodiac with Whole Sign houses.</p>
        <div className="birth-chart-privacy"><span aria-hidden="true">{"\u2726"}</span><p><strong>Private by design.</strong> Birth details stay in this page&apos;s temporary browser memory. They are not saved or sent to an external service.</p></div>
      </div>

        <div className="birth-chart-form-panel">
        <form className="birth-chart-form" aria-labelledby="birth-chart-calculator-title" aria-busy={isCalculating} noValidate onSubmit={handleSubmit}>
          <label htmlFor="birth-full-name">Name <span>(optional)</span></label>
          <input id="birth-full-name" name="fullName" type="text" autoComplete="off" maxLength={100} value={fullName} onChange={(event) => { setFullName(event.target.value); setChartResult(null); setChartName(""); }} />

          <div className="birth-chart-date-grid">
            <div><label htmlFor="birth-date">Date of birth <span aria-hidden="true">*</span></label><input id="birth-date" name="birthDate" type="date" autoComplete="off" required aria-invalid={invalidField === "date"} aria-describedby={invalidField === "date" && formMessage ? "birth-chart-form-error" : "birth-date-hint"} value={birthDate} onChange={(event) => { setBirthDate(event.target.value); setChartResult(null); setInvalidField(null); setFormMessage(""); }} /><span className="birth-chart-field-hint" id="birth-date-hint">Use the local date at the birthplace.</span></div>
            <div><label htmlFor="birth-time">Time of birth <span aria-hidden="true">*</span></label><input id="birth-time" name="birthTime" type="time" autoComplete="off" required aria-invalid={invalidField === "time"} aria-describedby={invalidField === "time" && formMessage ? "birth-chart-form-error" : "birth-time-hint"} value={birthTime} onChange={(event) => { setBirthTime(event.target.value); setChartResult(null); setInvalidField(null); setFormMessage(""); }} /><span className="birth-chart-field-hint" id="birth-time-hint">Use the local time shown on the birth record.</span></div>
          </div>
          <label htmlFor="birth-city">Birth city <span aria-hidden="true">*</span></label>
          <input
            id="birth-city"
            name="birthCity"
            type="search"
            aria-invalid={invalidField === "city"}
            aria-describedby={invalidField === "city" && formMessage ? "birth-chart-form-error" : "birth-city-hint"}
            autoComplete="off"
            placeholder="Search a city, region or country"
            required
            value={cityText}
            onChange={(event) => handleCityInput(event.target.value)}
          />
          <p className="birth-chart-field-hint" id="birth-city-hint">Choose a suggestion to use its coordinates and IANA timezone.</p>
          {(isSearching || searchState.status !== "empty") && (
            <div className="birth-chart-city-status" role="status" aria-live="polite">
              {isSearching && <p>Loading local city list...</p>}
              {searchState.status === "results" && (
                <ul className="birth-chart-city-options" aria-label="Matching birthplaces">
                  {searchState.cities.map((city) => (
                    <li key={city.geonameId}>
                      <button type="button" onClick={() => selectCity(city)}>
                        <strong>{city.name}</strong><span>{[city.region, city.country].filter(Boolean).join(", ")}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {searchState.status === "no-results" && <p>No matching cities found. Try another spelling or a nearby larger city.</p>}
              {searchState.status === "error" && <p>{searchState.message}</p>}
            </div>
          )}
          {selectedCity && (
            <div className="birth-chart-selected-city" role="status" aria-live="polite">
              <strong>{cityLabel(selectedCity)}</strong>
              <span>{selectedCity.timeZone}</span>
              <small>Coordinates: {selectedCity.latitude.toFixed(4)}, {selectedCity.longitude.toFixed(4)} (east-positive longitude)</small>
            </div>
          )}

          {formMessage && <p className="birth-chart-form-message" id="birth-chart-form-error" role="alert" aria-live="assertive">{formMessage}</p>}
          <button className="button button-gold birth-chart-submit" type="submit" disabled={isCalculating}>{isCalculating ? "Calculating locally..." : "Calculate my chart"} <span aria-hidden="true">{"\u2726"}</span></button>
        </form>
        {isCalculating ? (
          <div className="birth-chart-calculation-state" role="status" aria-live="polite"><span className="birth-chart-spinner" aria-hidden="true" />Calculating the chart locally from these details...</div>
        ) : !chartResult && !formMessage ? (
          <div className="birth-chart-empty-state"><span aria-hidden="true">{"\u2726"}</span><strong>Your chart will appear here</strong><p>Complete the date, time and birthplace fields to see calculated placements and houses.</p></div>
        ) : null}
      </div>

      {chartResult?.ok && <ChartResults chart={chartResult.chart} name={chartName} />}
    </section>
  );
}
