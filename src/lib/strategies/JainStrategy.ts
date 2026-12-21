import { calculatePanchang } from '@/lib/panchang';
import { CalendarStrategy, type TraditionPanchang } from './CalendarStrategy';

export class JainStrategy implements CalendarStrategy {
  name = 'Vira Samvat';

  calculate(date: Date, lat: number, lon: number, timezone?: string): TraditionPanchang {
    const p = calculatePanchang(date, lat, lon, timezone);
    return {
      ...p,
      samvatYear: date.getFullYear() + 527,
      eraName: 'V.N.S.',
    };
  }

  getLabels() {
    return {
      monthLabel: 'Masa',
      yearLabel: 'Vira Samvat',
      dayLabel: 'Tithi',
    };
  }
}
