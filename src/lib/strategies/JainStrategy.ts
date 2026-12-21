import { calculatePanchang } from '@/lib/panchang';
import { CalendarStrategy, type TraditionPanchang } from './CalendarStrategy';
import { civilDateOf, viraNirvanaYear } from '@/lib/calendar/era-year';

export class JainStrategy implements CalendarStrategy {
  name = 'Vira Samvat';

  calculate(date: Date, lat: number, lon: number, timezone?: string): TraditionPanchang {
    const p = calculatePanchang(date, lat, lon, timezone);
    return {
      ...p,
      // Turns at Kartika Shukla 1, not 1 January.
      samvatYear: viraNirvanaYear(civilDateOf(date, timezone)) ?? 0,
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
