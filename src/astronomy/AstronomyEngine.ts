import * as Astronomy from 'astronomy-engine';

export type PlanetKey =
  | 'mercury'
  | 'venus'
  | 'earth'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune';

export type EphemerisValidity =
  | 'high-precision'
  | 'extended-ephemeris'
  | 'keplerian-extrapolation';

export interface GeoLocation {
  name: string;
  latitude: number; // degrees N
  longitude: number; // degrees E
  elevationMeters?: number;
}

export const PRESET_LOCATIONS: GeoLocation[] = [
  { name: 'Geneva, Switzerland', latitude: 46.2044, longitude: 6.1432 },
  { name: 'Greenwich, London', latitude: 51.4769, longitude: -0.0005 },
  { name: 'Prague, Czechia', latitude: 50.0870, longitude: 14.4208 },
  { name: 'New York, USA', latitude: 40.7128, longitude: -74.0060 },
  { name: 'San Francisco, USA', latitude: 37.7749, longitude: -122.4194 },
  { name: 'Tokyo, Japan', latitude: 35.6762, longitude: 139.6503 },
  { name: 'Sydney, Australia', latitude: -33.8688, longitude: 151.2093 },
  { name: 'Zurich, Switzerland', latitude: 47.3769, longitude: 8.5417 }
];

export interface PlanetPhysicalData {
  key: PlanetKey;
  name: string;
  body: Astronomy.Body;
  gearId: string;
  /** True sidereal orbital period in mean solar days */
  orbitalPeriodDays: number;
  /** Semi-major axis in AU */
  semiMajorAxisAU: number;
  /** Orbital eccentricity */
  eccentricity: number;
  /** Axial obliquity in degrees */
  axialTiltDeg: number;
  /** Sidereal rotation period in hours (negative = retrograde spin) */
  rotationPeriodHours: number;
  /** J2000 mean heliocentric ecliptic longitude (degrees) */
  j2000MeanLongitudeDeg: number;
  /** Physical radius in km */
  radiusKm: number;
  /** Compressed orrery radius in meters (for Instrument View) */
  orreryRadiusM: number;
  /** Exaggerated visual sphere radius in meters (for Instrument View) */
  orrerySphereRadiusM: number;
  /** Expanded spatial radius in meters (for Astronomical View) */
  astroRadiusM: number;
  /** Sphere radius in Astronomical View */
  astroSphereRadiusM: number;
}

export const PLANET_CATALOG: PlanetPhysicalData[] = [
  {
    key: 'mercury',
    name: 'Mercury',
    body: Astronomy.Body.Mercury,
    gearId: 'mercury_tube_wheel',
    orbitalPeriodDays: 87.969257,
    semiMajorAxisAU: 0.3871,
    eccentricity: 0.2056,
    axialTiltDeg: 0.03,
    rotationPeriodHours: 1407.6,
    j2000MeanLongitudeDeg: 252.2509,
    radiusKm: 2439.7,
    orreryRadiusM: 0.088,
    orrerySphereRadiusM: 0.0085,
    astroRadiusM: 0.38,
    astroSphereRadiusM: 0.022
  },
  {
    key: 'venus',
    name: 'Venus',
    body: Astronomy.Body.Venus,
    gearId: 'venus_tube_wheel',
    orbitalPeriodDays: 224.700799,
    semiMajorAxisAU: 0.7233,
    eccentricity: 0.0068,
    axialTiltDeg: 177.36,
    rotationPeriodHours: -5832.5,
    j2000MeanLongitudeDeg: 181.9798,
    radiusKm: 6051.8,
    orreryRadiusM: 0.124,
    orrerySphereRadiusM: 0.0125,
    astroRadiusM: 0.58,
    astroSphereRadiusM: 0.032
  },
  {
    key: 'earth',
    name: 'Earth',
    body: Astronomy.Body.Earth,
    gearId: 'earth_tube_wheel',
    orbitalPeriodDays: 365.256363,
    semiMajorAxisAU: 1.0,
    eccentricity: 0.0167,
    axialTiltDeg: 23.439,
    rotationPeriodHours: 23.9345,
    j2000MeanLongitudeDeg: 100.4664,
    radiusKm: 6371.0,
    orreryRadiusM: 0.168,
    orrerySphereRadiusM: 0.014,
    astroRadiusM: 0.82,
    astroSphereRadiusM: 0.036
  },
  {
    key: 'mars',
    name: 'Mars',
    body: Astronomy.Body.Mars,
    gearId: 'mars_tube_wheel',
    orbitalPeriodDays: 686.979586,
    semiMajorAxisAU: 1.5237,
    eccentricity: 0.0934,
    axialTiltDeg: 25.19,
    rotationPeriodHours: 24.6229,
    j2000MeanLongitudeDeg: 355.433,
    radiusKm: 3389.5,
    orreryRadiusM: 0.214,
    orrerySphereRadiusM: 0.0105,
    astroRadiusM: 1.08,
    astroSphereRadiusM: 0.028
  },
  {
    key: 'jupiter',
    name: 'Jupiter',
    body: Astronomy.Body.Jupiter,
    gearId: 'jupiter_tube_wheel',
    orbitalPeriodDays: 4332.589,
    semiMajorAxisAU: 5.2034,
    eccentricity: 0.0489,
    axialTiltDeg: 3.13,
    rotationPeriodHours: 9.925,
    j2000MeanLongitudeDeg: 34.3515,
    radiusKm: 69911,
    orreryRadiusM: 0.272,
    orrerySphereRadiusM: 0.025,
    astroRadiusM: 1.52,
    astroSphereRadiusM: 0.072
  },
  {
    key: 'saturn',
    name: 'Saturn',
    body: Astronomy.Body.Saturn,
    gearId: 'saturn_tube_wheel',
    orbitalPeriodDays: 10759.22,
    semiMajorAxisAU: 9.5371,
    eccentricity: 0.0565,
    axialTiltDeg: 26.73,
    rotationPeriodHours: 10.656,
    j2000MeanLongitudeDeg: 50.0774,
    radiusKm: 58232,
    orreryRadiusM: 0.340,
    orrerySphereRadiusM: 0.021,
    astroRadiusM: 2.02,
    astroSphereRadiusM: 0.062
  },
  {
    key: 'uranus',
    name: 'Uranus',
    body: Astronomy.Body.Uranus,
    gearId: 'uranus_tube_wheel',
    orbitalPeriodDays: 30685.4,
    semiMajorAxisAU: 19.1913,
    eccentricity: 0.0457,
    axialTiltDeg: 97.77,
    rotationPeriodHours: -17.24,
    j2000MeanLongitudeDeg: 314.055,
    radiusKm: 25362,
    orreryRadiusM: 0.398,
    orrerySphereRadiusM: 0.0155,
    astroRadiusM: 2.52,
    astroSphereRadiusM: 0.044
  },
  {
    key: 'neptune',
    name: 'Neptune',
    body: Astronomy.Body.Neptune,
    gearId: 'neptune_tube_wheel',
    orbitalPeriodDays: 60189.0,
    semiMajorAxisAU: 30.069,
    eccentricity: 0.0113,
    axialTiltDeg: 28.32,
    rotationPeriodHours: 16.11,
    j2000MeanLongitudeDeg: 304.3487,
    radiusKm: 24622,
    orreryRadiusM: 0.448,
    orrerySphereRadiusM: 0.015,
    astroRadiusM: 3.02,
    astroSphereRadiusM: 0.042
  }
];

export interface PlanetEphemeris {
  key: PlanetKey;
  heliocentricLongitudeDeg: number; // 0..360 ecliptic longitude
  heliocentricDistanceAU: number;
  geocentricLongitudeDeg: number;
  isRetrograde: boolean;
}

export interface AstronomicalSnapshot {
  utcMs: number;
  yearDecimal: number;
  validity: EphemerisValidity;
  validityLabel: string;
  /** Solar apparent ecliptic longitude 0..360 (0=Aries/Vernal Equinox, 90=Cancer, 180=Libra, 270=Capricorn) */
  solarLongitudeDeg: number;
  zodiacSign: string;
  zodiacSymbol: string;
  zodiacDegree: number;
  /** Equation of Time in minutes (-16.4 to +14.3 min; apparent solar minus mean solar) */
  equationOfTimeMinutes: number;
  /** Solar altitude at observer location in degrees */
  solarAltitudeDeg: number;
  /** Local sunrise / sunset in local decimal hours (null for polar day/night) */
  sunriseLocalHour: number | null;
  sunsetLocalHour: number | null;
  daylightHours: number;
  /** Greenwich & Local Sidereal Time in hours (0..24) */
  gmstHours: number;
  lmstHours: number;
  /** Lunar phase 0..360 (0=New, 90=First Qtr, 180=Full, 270=Last Qtr) */
  lunarPhaseDeg: number;
  lunarIllumination: number; // 0..1
  lunarAgeDays: number;
  lunarPhaseName: string;
  /** Planetary heliocentric & geocentric positions */
  planets: Record<PlanetKey, PlanetEphemeris>;
  /** Next notable astronomical events (cached/lazy for performance) */
  nextSolsticeOrEquinox?: { label: string; date: Date };
  nextLunarEclipse?: { kind: string; peak: Date };
  nextSolarEclipse?: { kind: string; peak: Date };
}

export interface HumanLifetimeReport {
  birthDateISO: string;
  daysLived: number;
  earthRotations: number;
  solarOrbits: number;
  lunarCycles: number;
  mercuryOrbits: number;
  venusOrbits: number;
  marsOrbits: number;
  jupiterOrbits: number;
  saturnOrbits: number;
  uranusOrbits: number;
  neptuneOrbits: number;
  distanceTraveledKm: number;
}

const ZODIAC_SIGNS: Array<{ name: string; symbol: string }> = [
  { name: 'Aries', symbol: '♈' },
  { name: 'Taurus', symbol: '♉' },
  { name: 'Gemini', symbol: '♊' },
  { name: 'Cancer', symbol: '♋' },
  { name: 'Leo', symbol: '♌' },
  { name: 'Virgo', symbol: '♍' },
  { name: 'Libra', symbol: '♎' },
  { name: 'Scorpio', symbol: '♏' },
  { name: 'Sagittarius', symbol: '♐' },
  { name: 'Capricorn', symbol: '♑' },
  { name: 'Aquarius', symbol: '♒' },
  { name: 'Pisces', symbol: '♓' }
];

const J2000_UTC_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
const MS_PER_DAY = 86_400_000;
const TWO_PI = Math.PI * 2;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

function normDeg(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function normHours(h: number): number {
  return ((h % 24) + 24) % 24;
}

export function getLunarPhaseName(phaseDeg: number): string {
  const p = normDeg(phaseDeg);
  if (p < 11.25 || p >= 348.75) return 'New Moon';
  if (p < 78.75) return 'Waxing Crescent';
  if (p < 101.25) return 'First Quarter';
  if (p < 168.75) return 'Waxing Gibbous';
  if (p < 191.25) return 'Full Moon';
  if (p < 258.75) return 'Waning Gibbous';
  if (p < 281.25) return 'Last Quarter';
  return 'Waning Crescent';
}

export function classifyEphemerisValidity(year: number): {
  validity: EphemerisValidity;
  label: string;
} {
  if (year >= 1600 && year <= 2500) {
    return {
      validity: 'high-precision',
      label: 'VSOP87 / ELP2000 Verified Ephemeris'
    };
  }
  if (year >= 0 && year <= 4000) {
    return {
      validity: 'extended-ephemeris',
      label: 'Extended Analytical Ephemeris (±arcmin)'
    };
  }
  return {
    validity: 'keplerian-extrapolation',
    label: 'Long-Range Keplerian Extrapolation (Beyond Ephemeris Bounds)'
  };
}

/**
 * Computes Equation of Time in minutes (Apparent Solar Time − Mean Solar Time).
 * Uses accurate solar RA vs mean longitude difference when inside ephemeris bounds,
 * falling back to standard Spencer/Meeus analytical series for extreme ±10,000-year epochs.
 */
function computeEquationOfTimeMinutes(daysSinceJ2000: number, astroTime: Astronomy.AstroTime | null): number {
  if (astroTime) {
    try {
      const sunEq = Astronomy.Equator(
        Astronomy.Body.Sun,
        astroTime,
        new Astronomy.Observer(0, 0, 0),
        true,
        true
      );
      const meanSunLonDeg = normDeg(280.46061837 + 0.98564736629 * daysSinceJ2000);
      const raDeg = sunEq.ra * 15;
      let diffDeg = meanSunLonDeg - raDeg;
      if (diffDeg > 180) diffDeg -= 360;
      if (diffDeg < -180) diffDeg += 360;
      return diffDeg * 4; // 1 deg = 4 minutes of time
    } catch {
      // Fallback below
    }
  }
  // Analytical approximation
  const B = TWO_PI * ((daysSinceJ2000 % 365.2422) / 365.2422);
  return 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
}

/**
 * Pure Keplerian fallback for extreme epochs beyond astronomy-engine range (e.g. -8000 to +12000).
 */
function keplerianLongitudeDeg(planet: PlanetPhysicalData, daysSinceJ2000: number): number {
  const meanLon = normDeg(planet.j2000MeanLongitudeDeg + (360 / planet.orbitalPeriodDays) * daysSinceJ2000);
  // First-order equation of center 2*e*sin(M)
  const M = meanLon * DEG_TO_RAD;
  const eqCenterDeg = 2 * planet.eccentricity * Math.sin(M) * RAD_TO_DEG;
  return normDeg(meanLon + eqCenterDeg);
}

export class AstronomyCalculator {
  private lastRiseSetDayKey = '';
  private cachedSunrise: number | null = 6.5;
  private cachedSunset: number | null = 18.5;
  private cachedDaylight = 12.0;

  private lastEventsYearKey = Number.NaN;
  private cachedNextSeason?: { label: string; date: Date };
  private cachedLunarEclipse?: { kind: string; peak: Date };
  private cachedSolarEclipse?: { kind: string; peak: Date };

  /**
   * Computes a complete astronomical snapshot for any UTC timestamp and geographic observer.
   * Handles +/- 10,000 years seamlessly while explicitly reporting ephemeris validity.
   */
  public compute(utcMs: number, location: GeoLocation, timezoneOffsetMinutes = 0): AstronomicalSnapshot {
    const daysSinceJ2000 = (utcMs - J2000_UTC_MS) / MS_PER_DAY;
    const yearDecimal = 2000 + daysSinceJ2000 / 365.2425;
    const { validity, label: validityLabel } = classifyEphemerisValidity(yearDecimal);

    const canUseAstroEngine = yearDecimal >= -2900 && yearDecimal <= 6900;
    const date = new Date(utcMs);
    let astroTime: Astronomy.AstroTime | null = null;
    if (canUseAstroEngine) {
      try {
        astroTime = Astronomy.MakeTime(date);
      } catch {
        astroTime = null;
      }
    }

    // 1. Solar longitude & zodiac
    let solarLongitudeDeg: number;
    if (astroTime) {
      solarLongitudeDeg = normDeg(Astronomy.SunPosition(astroTime).elon);
    } else {
      const earthLon = keplerianLongitudeDeg(PLANET_CATALOG[2], daysSinceJ2000);
      solarLongitudeDeg = normDeg(earthLon + 180);
    }
    const zodiacIdx = Math.floor(solarLongitudeDeg / 30) % 12;
    const zodiacSign = ZODIAC_SIGNS[zodiacIdx].name;
    const zodiacSymbol = ZODIAC_SIGNS[zodiacIdx].symbol;
    const zodiacDegree = solarLongitudeDeg % 30;

    // 2. Equation of time
    const equationOfTimeMinutes = computeEquationOfTimeMinutes(daysSinceJ2000, astroTime);

    // 3. Sidereal time (GMST & LMST)
    let gmstHours: number;
    if (astroTime) {
      gmstHours = normHours(Astronomy.SiderealTime(astroTime));
    } else {
      gmstHours = normHours(18.697374558 + 24.06570982441908 * daysSinceJ2000);
    }
    const lmstHours = normHours(gmstHours + location.longitude / 15);

    // 4. Lunar phase & illumination
    let lunarPhaseDeg: number;
    let lunarIllumination: number;
    if (astroTime) {
      lunarPhaseDeg = normDeg(Astronomy.MoonPhase(astroTime));
      lunarIllumination = Astronomy.Illumination(Astronomy.Body.Moon, astroTime).phase_fraction;
    } else {
      const refNewMoonMs = Date.UTC(2000, 0, 6, 18, 14, 0);
      const frac = (((utcMs - refNewMoonMs) / (29.530588853 * MS_PER_DAY)) % 1 + 1) % 1;
      lunarPhaseDeg = frac * 360;
      lunarIllumination = 0.5 * (1 - Math.cos(frac * TWO_PI));
    }
    const lunarAgeDays = (lunarPhaseDeg / 360) * 29.530588853;
    const lunarPhaseName = getLunarPhaseName(lunarPhaseDeg);

    // 5. Sunrise, sunset, solar altitude (cached per civil day & location for 60 FPS!)
    const observer = new Astronomy.Observer(location.latitude, location.longitude, location.elevationMeters ?? 0);
    let solarAltitudeDeg = 0;

    if (astroTime) {
      try {
        const sunEq = Astronomy.Equator(Astronomy.Body.Sun, astroTime, observer, true, true);
        const hor = Astronomy.Horizon(astroTime, observer, sunEq.ra, sunEq.dec, 'normal');
        solarAltitudeDeg = hor.altitude;
      } catch {
        solarAltitudeDeg = 0;
      }

      const dayKey = `${Math.floor((utcMs - timezoneOffsetMinutes * 60000) / MS_PER_DAY)}:${location.latitude.toFixed(2)}:${location.longitude.toFixed(2)}`;
      if (dayKey !== this.lastRiseSetDayKey) {
        this.lastRiseSetDayKey = dayKey;
        this.updateRiseSetCache(utcMs, observer, timezoneOffsetMinutes);
      }
    } else {
      // Analytical approximation for extreme deep-time epochs
      const decRad = Math.asin(Math.sin(23.44 * DEG_TO_RAD) * Math.sin(solarLongitudeDeg * DEG_TO_RAD));
      const latRad = location.latitude * DEG_TO_RAD;
      const cosH0 = -Math.tan(latRad) * Math.tan(decRad);
      if (cosH0 <= -1) {
        this.cachedSunrise = null;
        this.cachedSunset = null;
        this.cachedDaylight = 24;
      } else if (cosH0 >= 1) {
        this.cachedSunrise = null;
        this.cachedSunset = null;
        this.cachedDaylight = 0;
      } else {
        const halfDay = (Math.acos(cosH0) * RAD_TO_DEG) / 15;
        this.cachedSunrise = 12 - halfDay;
        this.cachedSunset = 12 + halfDay;
        this.cachedDaylight = halfDay * 2;
      }
    }

    // 6. All 8 planets (heliocentric + geocentric + retrograde detection)
    const planets = {} as Record<PlanetKey, PlanetEphemeris>;
    let earthVec: { x: number; y: number } = { x: 1, y: 0 };

    // Compute heliocentric positions first
    const helioCoords = new Map<PlanetKey, { x: number; y: number; r: number; lonDeg: number }>();
    for (const p of PLANET_CATALOG) {
      let lonDeg: number;
      let distAU = p.semiMajorAxisAU;
      if (astroTime) {
        try {
          const vec = Astronomy.HelioVector(p.body, astroTime);
          // Convert equatorial J2000 vector to ecliptic plane using obliquity 23.4392911 deg
          const eps = 23.4392911 * DEG_TO_RAD;
          const xEcl = vec.x;
          const yEcl = vec.y * Math.cos(eps) + vec.z * Math.sin(eps);
          lonDeg = normDeg(Math.atan2(yEcl, xEcl) * RAD_TO_DEG);
          distAU = Math.hypot(vec.x, vec.y, vec.z);
        } catch {
          lonDeg = keplerianLongitudeDeg(p, daysSinceJ2000);
        }
      } else {
        lonDeg = keplerianLongitudeDeg(p, daysSinceJ2000);
      }
      const rad = lonDeg * DEG_TO_RAD;
      const coord = { x: distAU * Math.cos(rad), y: distAU * Math.sin(rad), r: distAU, lonDeg };
      helioCoords.set(p.key, coord);
      if (p.key === 'earth') {
        earthVec = { x: coord.x, y: coord.y };
      }
    }

    // Compute geocentric longitudes & retrograde motion (via 1-day delta when needed)
    for (const p of PLANET_CATALOG) {
      const c = helioCoords.get(p.key)!;
      let geoLonDeg: number;
      let isRetrograde = false;
      if (p.key === 'earth') {
        geoLonDeg = normDeg(c.lonDeg + 180);
      } else {
        geoLonDeg = normDeg(Math.atan2(c.y - earthVec.y, c.x - earthVec.x) * RAD_TO_DEG);
        // Check angular velocity over +1 day to detect apparent retrograde
        const futureLon = keplerianLongitudeDeg(p, daysSinceJ2000 + 1);
        const futureEarthLon = keplerianLongitudeDeg(PLANET_CATALOG[2], daysSinceJ2000 + 1);
        const fx = c.r * Math.cos(futureLon * DEG_TO_RAD);
        const fy = c.r * Math.sin(futureLon * DEG_TO_RAD);
        const ex = Math.cos(futureEarthLon * DEG_TO_RAD);
        const ey = Math.sin(futureEarthLon * DEG_TO_RAD);
        const geoLonTomorrow = normDeg(Math.atan2(fy - ey, fx - ex) * RAD_TO_DEG);
        let dLon = geoLonTomorrow - geoLonDeg;
        if (dLon > 180) dLon -= 360;
        if (dLon < -180) dLon += 360;
        isRetrograde = dLon < 0;
      }

      planets[p.key] = {
        key: p.key,
        heliocentricLongitudeDeg: c.lonDeg,
        heliocentricDistanceAU: c.r,
        geocentricLongitudeDeg: geoLonDeg,
        isRetrograde
      };
    }

    // 7. Cached astronomical events (equinoxes/solstices + next eclipses, refreshed when year changes)
    const yearInt = Math.floor(yearDecimal);
    if (astroTime && yearInt >= 1600 && yearInt <= 2500 && yearInt !== this.lastEventsYearKey) {
      this.lastEventsYearKey = yearInt;
      this.updateAstronomicalEventsCache(date, yearInt);
    } else if (!astroTime || yearInt < 1600 || yearInt > 2500) {
      this.cachedNextSeason = undefined;
      this.cachedLunarEclipse = undefined;
      this.cachedSolarEclipse = undefined;
      this.lastEventsYearKey = Number.NaN;
    }

    return {
      utcMs,
      yearDecimal,
      validity,
      validityLabel,
      solarLongitudeDeg,
      zodiacSign,
      zodiacSymbol,
      zodiacDegree,
      equationOfTimeMinutes,
      solarAltitudeDeg,
      sunriseLocalHour: this.cachedSunrise,
      sunsetLocalHour: this.cachedSunset,
      daylightHours: this.cachedDaylight,
      gmstHours,
      lmstHours,
      lunarPhaseDeg,
      lunarIllumination,
      lunarAgeDays,
      lunarPhaseName,
      planets,
      nextSolsticeOrEquinox: this.cachedNextSeason,
      nextLunarEclipse: this.cachedLunarEclipse,
      nextSolarEclipse: this.cachedSolarEclipse
    };
  }

  private updateRiseSetCache(utcMs: number, observer: Astronomy.Observer, tzOffsetMin: number): void {
    try {
      // Find local midnight in UTC
      const localMs = utcMs - tzOffsetMin * 60000;
      const localDayStartUtcMs = Math.floor(localMs / MS_PER_DAY) * MS_PER_DAY + tzOffsetMin * 60000;
      const startDate = new Date(localDayStartUtcMs);

      const rise = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, +1, startDate, 1);
      const set = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, startDate, 1);

      const toLocalHour = (t: Astronomy.AstroTime | null): number | null => {
        if (!t) return null;
        const ms = t.date.getTime() - tzOffsetMin * 60000;
        const dayFrac = (((ms % MS_PER_DAY) + MS_PER_DAY) % MS_PER_DAY) / MS_PER_DAY;
        return dayFrac * 24;
      };

      this.cachedSunrise = toLocalHour(rise);
      this.cachedSunset = toLocalHour(set);

      if (this.cachedSunrise !== null && this.cachedSunset !== null) {
        let dl = this.cachedSunset - this.cachedSunrise;
        if (dl < 0) dl += 24;
        this.cachedDaylight = dl;
      } else {
        this.cachedDaylight = 12;
      }
    } catch {
      this.cachedSunrise = 6.0;
      this.cachedSunset = 18.0;
      this.cachedDaylight = 12.0;
    }
  }

  private updateAstronomicalEventsCache(date: Date, year: number): void {
    try {
      const seasons = Astronomy.Seasons(year);
      const candidates = [
        { label: 'Vernal Equinox', date: seasons.mar_equinox.date },
        { label: 'Summer Solstice', date: seasons.jun_solstice.date },
        { label: 'Autumnal Equinox', date: seasons.sep_equinox.date },
        { label: 'Winter Solstice', date: seasons.dec_solstice.date }
      ];
      let nextSeason = candidates.find((c) => c.date.getTime() >= date.getTime());
      if (!nextSeason) {
        const nextYr = Astronomy.Seasons(year + 1);
        nextSeason = { label: 'Vernal Equinox', date: nextYr.mar_equinox.date };
      }
      this.cachedNextSeason = nextSeason;

      const lun = Astronomy.SearchLunarEclipse(date);
      this.cachedLunarEclipse = {
        kind: `${lun.kind.charAt(0).toUpperCase()}${lun.kind.slice(1)} Lunar Eclipse`,
        peak: lun.peak.date
      };

      const sol = Astronomy.SearchGlobalSolarEclipse(date);
      this.cachedSolarEclipse = {
        kind: `${sol.kind.charAt(0).toUpperCase()}${sol.kind.slice(1)} Solar Eclipse`,
        peak: sol.peak.date
      };
    } catch {
      this.cachedNextSeason = undefined;
      this.cachedLunarEclipse = undefined;
      this.cachedSolarEclipse = undefined;
    }
  }
}

/**
 * Computes "One Human Lifetime" orbital telemetry purely locally without storing personal data.
 */
export function computeHumanLifetime(birthDate: Date, referenceDate = new Date()): HumanLifetimeReport {
  const diffMs = Math.max(0, referenceDate.getTime() - birthDate.getTime());
  const daysLived = diffMs / MS_PER_DAY;
  const earthRotations = daysLived * 1.00273790935; // sidereal rotations
  const solarOrbits = daysLived / 365.256363;
  const lunarCycles = daysLived / 29.530588853;
  // Earth orbital circumference = 2 * pi * 149,597,870.7 km ≈ 939,951,143 km/orbit
  const distanceTraveledKm = solarOrbits * 939_951_143;

  return {
    birthDateISO: birthDate.toISOString().slice(0, 10),
    daysLived,
    earthRotations,
    solarOrbits,
    lunarCycles,
    mercuryOrbits: daysLived / 87.969257,
    venusOrbits: daysLived / 224.700799,
    marsOrbits: daysLived / 686.979586,
    jupiterOrbits: daysLived / 4332.589,
    saturnOrbits: daysLived / 10759.22,
    uranusOrbits: daysLived / 30685.4,
    neptuneOrbits: daysLived / 60189.0,
    distanceTraveledKm
  };
}
