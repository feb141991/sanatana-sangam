import { calculatePanchang } from '@/lib/panchang';
import { CalendarStrategy, type TraditionPanchang } from './CalendarStrategy';

export class NanakshahiStrategy implements CalendarStrategy {
  name = 'Nanakshahi Calendar';

  calculate(date: Date, lat: number, lon: number, timezone?: string): TraditionPanchang {
    const p = calculatePanchang(date, lat, lon, timezone);
    return {
      ...p,
      // Nanakshahi year starts in 1469 AD (Birth of Guru Nanak)
      samvatYear: date.getFullYear() - 1468,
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
