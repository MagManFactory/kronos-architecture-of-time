/**
 * Perpetual Calendar mechanical simulation (Assembly E).
 *
 * Models:
 *  - 48-month 4-year Program Cam (notches for 31, 30, 29, 28 days)
 *  - Grand Lever notch depth (determines midnight month-end jump of 1, 2, 3, or 4 teeth)
 *  - 31-day Date Star Wheel, 12-month Star Wheel, 7-day Weekday Star Wheel
 *  - Explicitly identified 400-Year Gregorian Century Correction Complication
 *    (suppresses leap day on years divisible by 100 unless divisible by 400:
 *     2000 = leap, 2100 = non-leap, 2200 = non-leap, 2300 = non-leap, 2400 = leap).
 */

export interface CalendarTransitionPreset {
  id: string;
  label: string;
  isoDate: string;
  description: string;
  activeComponents: string[];
}

export const CALENDAR_TRANSITION_PRESETS: CalendarTransitionPreset[] = [
  {
    id: 'leap-2000',
    label: 'Feb 28 → Feb 29, 2000',
    isoDate: '2000-02-28T23:59:45Z',
    description: '400-year Gregorian quadricentennial leap year: the Century Correction cam releases the leap-year notch, allowing February 29.',
    activeComponents: ['05.14 — 48-Month Program Cam', '05.16 — Grand Lever', '05.18 — 400-Year Century Correction Complication']
  },
  {
    id: 'after-leap-2000',
    label: 'Feb 29 → Mar 1, 2000',
    isoDate: '2000-02-29T23:59:45Z',
    description: 'Grand Lever senses the 29-day leap notch and advances the 31-tooth Date Star Wheel by 3 steps directly to March 1.',
    activeComponents: ['05.14 — 48-Month Program Cam', '05.15 — 31-Tooth Date Star Wheel', '05.16 — Grand Lever']
  },
  {
    id: 'century-2100',
    label: 'Feb 28 → Mar 1, 2100',
    isoDate: '2100-02-28T23:59:45Z',
    description: 'Gregorian century exception: 2100 is divisible by 4, yet NOT a leap year! The auxiliary 400-Year Century Complication overrides the 48-month cam so the date jumps 4 steps directly from Feb 28 to Mar 1.',
    activeComponents: ['05.18 — 400-Year Century Correction Complication (Simulated Auxiliary)', '05.14 — 48-Month Program Cam', '05.16 — Grand Lever']
  },
  {
    id: 'century-turn-2099',
    label: 'Dec 31, 2099 → Jan 1, 2100',
    isoDate: '2099-12-31T23:59:45Z',
    description: 'Turn of the 22nd century: Date, Month, Year, and Century wheels engage simultaneously at midnight.',
    activeComponents: ['05.15 — Date Star Wheel', '05.17 — 12-Month Wheel', '05.18 — Century Correction Complication']
  },
  {
    id: 'quadricentennial-2399',
    label: 'Dec 31, 2399 → Jan 1, 2400',
    isoDate: '2399-12-31T23:59:45Z',
    description: 'Completion of the full 400-year Gregorian calendar cycle: the Century Correction cam returns to its 0° quadricentennial home notch, restoring February 29 in 2400.',
    activeComponents: ['05.18 — 400-Year Century Correction Complication', '05.14 — 48-Month Program Cam', '05.17 — 12-Month Wheel']
  }
];

export interface PerpetualCalendarState {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  weekday: number; // 0=Sun..6=Sat
  weekdayName: string;
  monthName: string;
  daysInMonth: number;
  isLeapYear: boolean;
  isCenturyExceptionYear: boolean; // e.g., 2100, 2200, 2300
  isQuadricentennialLeapYear: boolean; // e.g., 2000, 2400
  /** Position in 4-year cycle: 1, 2, 3, or 4 (4 = Leap Year) */
  leapCycleYear: 1 | 2 | 3 | 4;
  /** Index 0..47 on the 48-month mechanical program wheel */
  programWheelIndex: number;
  /** Program wheel rotation angle (radians) */
  programWheelAngleRad: number;
  /** Grand lever depression depth: 0 (31d), 1 (30d), 2 (29d), 3 (28d) */
  grandLeverDepth: 0 | 1 | 2 | 3;
  /** Date star wheel angle (radians, 31 teeth) */
  dateStarAngleRad: number;
  /** Month wheel angle (radians, 12 sectors) */
  monthWheelAngleRad: number;
  /** Weekday wheel angle (radians, 7 sectors) */
  weekdayAngleRad: number;
  /** 400-year Gregorian Century Correction wheel angle (radians) */
  centuryWheelAngleRad: number;
  /** True when the Century Correction auxiliary complication is actively overriding the 48-month cam */
  centuryOverrideActive: boolean;
  /** Active mechanical explanation for current date */
  mechanismNote: string;
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export function isGregorianLeapYear(year: number): boolean {
  if (year % 400 === 0) return true;
  if (year % 100 === 0) return false;
  return year % 4 === 0;
}

export function getDaysInGregorianMonth(year: number, month1To12: number): number {
  switch (month1To12) {
    case 2:
      return isGregorianLeapYear(year) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

/**
 * Evaluates the mechanical state of the Perpetual Calendar for any UTC or local date.
 */
export function evaluatePerpetualCalendar(date: Date, useUTC = false): PerpetualCalendarState {
  const year = useUTC ? date.getUTCFullYear() : date.getFullYear();
  const month = (useUTC ? date.getUTCMonth() : date.getMonth()) + 1;
  const day = useUTC ? date.getUTCDate() : date.getDate();
  const weekday = useUTC ? date.getUTCDay() : date.getDay();

  const isLeap = isGregorianLeapYear(year);
  const isCenturyExceptionYear = year % 100 === 0 && year % 400 !== 0;
  const isQuadricentennialLeapYear = year % 400 === 0;
  const daysInMonth = getDaysInGregorianMonth(year, month);

  const mod4 = ((year % 4) + 4) % 4;
  const leapCycleYear = (mod4 === 0 ? 4 : mod4) as 1 | 2 | 3 | 4;
  const programWheelIndex = (leapCycleYear - 1) * 12 + (month - 1);
  const programWheelAngleRad = -(programWheelIndex / 48) * Math.PI * 2;

  const grandLeverDepth = (31 - daysInMonth) as 0 | 1 | 2 | 3;
  const dateStarAngleRad = -((day - 1) / 31) * Math.PI * 2;
  const monthWheelAngleRad = -((month - 1) / 12) * Math.PI * 2;
  const weekdayAngleRad = -(weekday / 7) * Math.PI * 2;

  const mod400 = ((year % 400) + 400) % 400;
  const centuryWheelAngleRad = -(mod400 / 400) * Math.PI * 2;
  const centuryOverrideActive = isCenturyExceptionYear && month === 2;

  let mechanismNote: string;
  if (centuryOverrideActive) {
    mechanismNote = `Century Correction active (${year}): auxiliary 400-year cam blocks the 48-month leap notch so February ends on the 28th.`;
  } else if (isQuadricentennialLeapYear && month === 2) {
    mechanismNote = `Quadricentennial leap year (${year}): 400-year cycle permits the 29-day February notch on the 48-month program wheel.`;
  } else if (isLeap && month === 2) {
    mechanismNote = `Leap year (${year}): Grand Lever drops to depth 2 (29 days) on the 48-month program cam.`;
  } else if (daysInMonth < 31) {
    mechanismNote = `Short month (${MONTHS[month - 1]}, ${daysInMonth} days): Grand Lever senses notch depth ${grandLeverDepth} to skip ${31 - daysInMonth} extra tooth step(s) at month-end.`;
  } else {
    mechanismNote = `Full 31-day month (${MONTHS[month - 1]}): Grand Lever rests on outer cam radius; single-tooth advance at midnight.`;
  }

  return {
    year,
    month,
    day,
    weekday,
    weekdayName: WEEKDAYS[weekday],
    monthName: MONTHS[month - 1],
    daysInMonth,
    isLeapYear: isLeap,
    isCenturyExceptionYear,
    isQuadricentennialLeapYear,
    leapCycleYear,
    programWheelIndex,
    programWheelAngleRad,
    grandLeverDepth,
    dateStarAngleRad,
    monthWheelAngleRad,
    weekdayAngleRad,
    centuryWheelAngleRad,
    centuryOverrideActive,
    mechanismNote
  };
}
