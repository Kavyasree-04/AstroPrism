# Birth-chart calculation prototype validation

This records fixed-data prototype checks, not a general accuracy certificate.

## Reproduction

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run build
```

The ephemeris and house-calculation modules accept an already-resolved UTC `Date`. The isolated `local-time.mts` utility converts a local birth date and time plus an IANA timezone to UTC using the bundled FormatJS Temporal timezone data. It detects invalid input, daylight-saving gaps and folds without sending or persisting birth details. The isolated city-search utility lazily fetches the local GeoNames dataset on its first non-empty query, indexes city and ASCII names in memory, and returns city coordinates and timezone metadata. No birth form is connected yet.

## Local birth time conversion

`local-time.mts` imports `@formatjs/temporal/standalone.js`, which supplies bundled IANA timezone histories instead of relying on the visitor's device timezone database. It uses `Temporal.ZonedDateTime.from(..., { disambiguation: "reject" })`. When rejection occurs, the utility compares the `earlier` and `later` candidates against the requested wall time to distinguish a nonexistent spring-forward time from an ambiguous fall-back time. It returns no UTC instant for either case.

Fixed test fixtures include `1990-01-01 09:15 Asia/Kolkata` → `1990-01-01T03:45:00.000Z`, New York summer-time conversions on `2000-07-01` and `1965-07-01`, and the New York 2024 spring gap and fall fold. These validate implementation behavior for those fixtures; they are not a claim of complete accuracy for all pre-1970 civil-time records. IANA documents that pre-1970 local-time data may be incomplete or unreliable for many locations. The selected city's timezone should be shown to the user for confirmation.

## Planetary comparison

Fixed timestamp: `2000-01-01T00:00:00.000Z`. JPL Horizons was queried for each body with observer ephemeris, `CENTER=500@399` (geocenter), `QUANTITIES=31` (apparent observer-centered ecliptic longitude/latitude), `ANG_FORMAT=DEG`, and DE441. Horizons describes this quantity as IAU 1976/1980 ecliptic-of-date apparent position including light-time, gravitational-deflection and stellar-aberration corrections.

Astronomy Engine values were generated locally with `SunPosition`, `EclipticGeoMoon`, and `Ecliptic(GeoVector(body, date, true))`. Differences are signed shortest-angle differences (Astronomy Engine minus JPL) for this one timestamp.

| Body | Engine longitude (deg) | JPL longitude (deg) | Difference (arcsec) |
|---|---:|---:|---:|
| Sun | 279.8589384 | 279.8592049 | -0.959 |
| Moon | 217.2933865 | 217.2933209 | +0.236 |
| Mercury | 271.1114359 | 271.1117994 | -1.309 |
| Venus | 240.9608559 | 240.9614017 | -1.965 |
| Mars | 327.5760644 | 327.5754592 | +2.179 |
| Jupiter | 25.2342453 | 25.2331086 | +4.092 |
| Saturn | 40.4063224 | 40.4058374 | +1.746 |
| Uranus | 314.7809881 | 314.7840519 | -11.030 |
| Neptune | 303.1776842 | 303.1752432 | +8.788 |
| Pluto | 251.4371280 | 251.4371500 | -0.079 |

All ten values met the test's 15-arcsecond threshold at this instant. The largest absolute measured difference was 11.030 arcseconds (Uranus). This single sample does not establish a general error bound. Add dates throughout the supported period and near sign transitions before making broad accuracy statements. Residuals can reflect differences in ephemeris, nutation, Earth-orientation and apparent-place conventions.

Engine GAST for this instant is 06:39:51.413. Astrodienst's 2000 geocentric ephemeris lists the January 1 sidereal-time entry as 06:39:51 at its displayed precision, a rounded one-instant check.

## Ascendant and obliquity

The Ascendant relation follows the arctangent formula in the Swiss Ephemeris house-calculation documentation. There are two antipodal horizon solutions; the implementation selects the eastern/rising one by requiring negative local hour angle.

True obliquity is extracted from Astronomy Engine's documented `Rotation_EQD_ECT(date)` transformation. For this rotation about the equinox axis, `atan2(rot[2][1], rot[1][1])` yields the angle between equator-of-date and true-ecliptic-of-date planes. At 2000-01-01 00:00 UTC it is 23.437683963 degrees. An independent check using the Meeus mean-obliquity polynomial plus the four dominant IAU 1980 nutation-in-obliquity terms gives 23.437694961 degrees, a residual of about -0.040 arcseconds. This abridged check is only for this epoch; it is not a complete nutation model.

Automated tests independently solve the ecliptic/horizon plane intersection through the library's coordinate rotation matrices, then compare the eastern solution with the trigonometric formula. They agree within 0.00001 degrees at these fixtures. This is a separate geometric path, not an external Swiss Ephemeris chart comparison. No independent Swiss Ephemeris Ascendant result has yet been measured, so do not call the Ascendant externally validated or accurate.

| UTC | Latitude | East longitude | Tested Ascendant |
|---|---:|---:|---:|
| 2000-01-01 00:00 | 51.4779 | 0.0000 | 187.029344 deg (Libra 7.029344 deg) |
| 2000-01-01 00:00 | 35.6762 | 139.6917 | 315.059399 deg (Aquarius 15.059399 deg) |
| 2000-01-01 12:00 | 51.4779 | 0.0000 | 24.266133 deg (Aries 24.266133 deg) |

## Whole Sign houses

House 1 is the tropical sign containing the exact Ascendant. Each following house is the next sign; planets are assigned by sign rather than degree distance from the Ascendant. The Greenwich midnight fixture has Libra rising, so Sun in Capricorn is house 4 and Moon in Scorpio is house 2. Sign-boundary behavior has a unit test.

## Unsupported cases and limitations

- Absolute latitudes of 66.5 degrees or higher are rejected pending validation around polar-circle edge behavior.
- The offline city-search utility is not connected to a form. It uses the local GeoNames cities1000 dataset (cities of population 1,000 or greater) and requires network access only to fetch the same-origin static JSON asset on first search; it sends no query to an external service.
- Birthplace coordinates and timezone are returned by the city-search utility, but no form currently combines a selected city with the local-time converter. Birth-time uncertainty is not assessed.
- Only tropical positions and Whole Sign houses are implemented. Sidereal zodiac/ayanamsa and other house systems are unsupported.
- Planet positions are geocentric; topocentric positions are not calculated.
- Planetary positions outside the tested fixtures and across historical/future date limits have not been validated. One J2000 comparison is not a broad accuracy guarantee.
- Ascendant results have a geometric cross-check but still need an independent Swiss Ephemeris or similarly trusted chart result for external validation.
- These astronomical calculations do not establish the validity of astrological interpretation.
