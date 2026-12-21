import { calculatePanchang } from '@/lib/panchang';
import { CalendarStrategy, type TraditionPanchang } from './CalendarStrategy';

export class VedicStrategy implements CalendarStrategy {
  name = 'Vedic Panchang';

  calculate(date: Date, lat: number, lon: number, timezone?: string): TraditionPanchang {
    return { ...calculatePanchang(date, lat, lon, timezone), eraName: 'Vikram Samvat' };
  }

  getLabels() {
    return {
      monthLabel: 'Masa',
      yearLabel: 'Samvat',
      dayLabel: 'Tithi',
    };
  }
}
