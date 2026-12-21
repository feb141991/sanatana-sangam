import { calculatePanchang } from '@/lib/panchang';
import { CalendarStrategy, type TraditionPanchang } from './CalendarStrategy';

export class BuddhistStrategy implements CalendarStrategy {
  name = 'Buddhist Lunar Calendar';

  calculate(date: Date, lat: number, lon: number, timezone?: string): TraditionPanchang {
    const p = calculatePanchang(date, lat, lon, timezone);
    return {
      ...p,
      samvatYear: date.getFullYear() + 544,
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
