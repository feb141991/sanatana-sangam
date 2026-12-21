import { calculatePanchang } from '@/lib/panchang';
import { CalendarStrategy, type TraditionPanchang } from './CalendarStrategy';
import { civilDateOf, nanakshahiYear } from '@/lib/calendar/era-year';

export class NanakshahiStrategy implements CalendarStrategy {
  name = 'Nanakshahi Calendar';

  calculate(date: Date, lat: number, lon: number, timezone?: string): TraditionPanchang {
    const p = calculatePanchang(date, lat, lon, timezone);
    return {
      ...p,
      // Turns on 1 Chet, not 1 January. 0 means no printed calendar settles the year, and none is shown.
      samvatYear: nanakshahiYear(civilDateOf(date, timezone)) ?? 0,
      eraName: 'Nanakshahi',
    };
  }

  getLabels() {
    return {
      monthLabel: 'Mahina',
      yearLabel: 'Nanakshahi Era',
      dayLabel: 'Date',
    };
  }
}
