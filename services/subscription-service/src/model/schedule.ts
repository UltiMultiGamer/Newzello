import type { Periodicity } from './types.js';

export interface Issue {
  number: number;
  date: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function parseDate(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new Error(`Некорректная дата ${value}`);
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (date.toISOString().slice(0, 10) !== value) throw new Error(`Некорректная дата ${value}`);
  return date;
}

export const formatDate = (date: Date) => date.toISOString().slice(0, 10);

export function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

/**
 * График выпусков в интервале [start, end).
 * Ежедневные газеты не выходят по воскресеньям.
 */
export function buildSchedule(periodicity: Periodicity, start: string, end: string): Issue[] {
  const from = parseDate(start);
  const to = parseDate(end);
  const dates: Date[] = [];

  if (periodicity === 'DAILY') {
    for (let t = from.getTime(); t < to.getTime(); t += DAY_MS) {
      const d = new Date(t);
      if (d.getUTCDay() !== 0) dates.push(d);
    }
  } else if (periodicity === 'WEEKLY' || periodicity === 'BIWEEKLY') {
    const step = (periodicity === 'WEEKLY' ? 7 : 14) * DAY_MS;
    for (let t = from.getTime(); t < to.getTime(); t += step) dates.push(new Date(t));
  } else {
    const stepMonths = periodicity === 'MONTHLY' ? 1 : 3;
    for (let i = 0; ; i += stepMonths) {
      const d = addMonths(from, i);
      if (d.getTime() >= to.getTime()) break;
      dates.push(d);
    }
  }

  return dates.map((d, i) => ({ number: i + 1, date: formatDate(d) }));
}
