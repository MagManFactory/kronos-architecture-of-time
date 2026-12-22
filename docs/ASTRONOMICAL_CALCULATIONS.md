# KRONOS — Astronomical Calculation Documentation

## 1. Ephemeris Engine (`src/astronomy/AstronomyEngine.ts`)

KRONOS uses the peer-reviewed open-source **`astronomy-engine`** library (derived from NASA JPL DE405 / VSOP87 / ELP2000-82B planetary and lunar series) to compute:

- **Heliocentric & Geocentric Ecliptic Longitudes & Distances** for Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, and Neptune, including real-time **apparent retrograde motion** detection.
- **Solar Apparent Ecliptic Longitude & Zodiac Position** (`0° Aries` Vernal Equinox through `360°`).
- **Equation of Time** (`apparent solar time − mean solar time`, ranging approximately `-16.4` to `+14.3` minutes).
- **Observer-Specific Sunrise, Sunset, Daylight Duration, and Solar Altitude** for any latitude/longitude.
- **Greenwich & Local Mean Sidereal Time (GMST / LMST)**.
- **Lunar Phase Angle (`0°–360°`), Illumination Fraction, and Lunar Age (`0–29.53 d`)**.
- **Astronomical Events**: Upcoming Equinoxes, Solstices, Global Solar Eclipses, and Lunar Eclipses.

## 2. Mechanical Mode vs Precision Mode

A core educational principle of KRONOS is **never conflating approximate mechanical gearing with precision celestial ephemeris**:

- **Precision Mode (Default)**: Planetary positions, solar zodiac, and the 3D lunar terminator track the verified astronomical ephemeris.
- **Mechanical Mode**: Planetary arms and the 3D lunar sphere are driven strictly by the modeled integer gear ratios calibrated at J2000.0. Red reference markers simultaneously show the true astronomical positions so visitors can visually measure how parts-per-million gear errors accumulate across 100, 1,000, and 10,000 years (Demonstration C).

## 3. Supported Ephemeris Validity Ranges (±10,000 Years)

| Year Range | Validity Tier | Calculation Method |
|---|---|---|
| **1600 – 2500 CE** | `high-precision` | Full VSOP87 / ELP2000 ephemeris (`astronomy-engine`); sub-arcminute precision; equinox/solstice & eclipse search active. |
| **0 – 4000 CE** | `extended-ephemeris` | Extended analytical series (`astronomy-engine`); gradually increasing long-term secular uncertainty. |
| **-8000 – 12000 CE (outside 0–4000)** | `keplerian-extrapolation` | First-order Keplerian analytical extrapolation. The UI explicitly displays an **`EXTRAPOLATED`** warning badge so visitors clearly distinguish exploratory deep-time simulation from verified ephemeris. |

## 4. Privacy-First Local Calculation

"One Human Lifetime" (Demonstration B) computes days lived, sidereal Earth rotations, planetary orbits, and approximate solar orbital distance strictly in-browser memory with zero network transmission or storage of birth dates.
