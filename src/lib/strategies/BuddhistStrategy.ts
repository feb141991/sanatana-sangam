import { calculatePanchang } from '@/lib/panchang';
import { CalendarStrategy, type TraditionPanchang } from './CalendarStrategy';
import { buddhistEraYear } from '@/lib/calendar/era-year';

export class BuddhistStrategy implements CalendarStrategy {
  name = 'Buddhist Lunar Calendar';

  calculate(date: Date, lat: number, lon: number, timezone?: string): TraditionPanchang {
    const p = calculatePanchang(date, lat, lon, timezone);
    return {
      ...p,
      // 0: no year is shown until a reckoning is chosen from a source (see era-year.ts).
      samvatYear: buddhistEraYear() ?? 0,
      eraName: 'B.E.',
    };
  }

  getLabels() {
    return {
      monthLabel: 'Month',
      yearLabel: 'Buddhist Era',
      dayLabel: 'Tithi',
    };
  }
}
