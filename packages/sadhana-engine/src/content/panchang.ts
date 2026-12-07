import {
  lahiriAyanamsha,
  normalizeAngle,
  dateToJde,
  getSolarApparentLongitude,
  getMoonPosition,
  getNutation,
  getSunriseSunsetTimesForCivilDate,
  civilDateAtOffset,
  civilDateOnMachineClock,
  getUtcOffsetHours,
  type CivilDate,
} from '@sangam/panchang-engine';

import type { Panchang, Vrata, Festival } from '../types';

const TITHIS = [
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi',
];

const NAKSHATRAS = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira',
  'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha', 'Magha',
  'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati',
  'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha',
  'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha',
  'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati',
];

const YOGAS = [
  'Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana',
  'Atiganda', 'Sukarma', 'Dhriti', 'Shula', 'Ganda',
  'Vriddhi', 'Dhruva', 'Vyaghata', 'Harshana', 'Vajra',
  'Siddhi', 'Vyatipata', 'Variyana', 'Parigha', 'Shiva',
  'Siddha', 'Sadhya', 'Shubha', 'Shukla', 'Brahma',
  'Indra', 'Vaidhriti',
];

const MOVABLE_KARANAS = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Garaja', 'Vanija', 'Vishti'];

const MASAS = [
  'Chaitra', 'Vaishakha', 'Jyeshtha', 'Ashadha',
  'Shravana', 'Bhadrapada', 'Ashwin', 'Kartik',
  'Margashirsha', 'Pausha', 'Magha', 'Phalguna',
];

const RITUS = ['Vasanta', 'Grishma', 'Varsha', 'Sharad', 'Hemanta', 'Shishira'];



function getTithiName(tithiNum: number, paksha: 'shukla' | 'krishna'): string {
  const tithiInPaksha = ((tithiNum - 1) % 15) + 1;
  if (tithiInPaksha === 15) {
    return paksha === 'shukla' ? 'Purnima' : 'Amavasya';
  }
  return TITHIS[tithiInPaksha - 1];
}

function getKaranaName(karanaNum: number): string {
  if (karanaNum === 1) return 'Kimstughna';
  if (karanaNum >= 58) {
    return ['Shakuni', 'Chatushpada', 'Naga'][karanaNum - 58] ?? 'Naga';
  }
  return MOVABLE_KARANAS[(karanaNum - 2) % MOVABLE_KARANAS.length];
}

function formatShortTime(date: Date, timeZone?: string): string {
  // Without a timeZone this is the machine's clock, which on a server is UTC.
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    ...(timeZone ? { timeZone } : {}),
  });
}

/** The calendar date at the place (given its offset) or on the machine's clock. */
function civilDateFor(date: Date, utcOffsetHours?: number): CivilDate {
  return utcOffsetHours !== undefined ? civilDateAtOffset(date, utcOffsetHours) : civilDateOnMachineClock(date);
}

function getApproxSunTimes(date: Date, lat: number, lng: number, utcOffsetHours?: number): { sunrise: Date; sunset: Date } {
  const civil = civilDateFor(date, utcOffsetHours);
  const utcMidnight = Date.UTC(civil.year, civil.month - 1, civil.day);
  const dayOfYear = Math.floor((utcMidnight - Date.UTC(civil.year, 0, 0)) / 86_400_000);
  const latRad = (lat * Math.PI) / 180;
  const declination = 23.45 * Math.sin((((360 / 365) * (284 + dayOfYear)) * Math.PI) / 180);
  const decRad = (declination * Math.PI) / 180;
  const cosH = (
    Math.cos((90.833 * Math.PI) / 180) / (Math.cos(latRad) * Math.cos(decRad)) -
    Math.tan(latRad) * Math.tan(decRad)
  );
  const hourAngle = (Math.acos(Math.max(-1, Math.min(1, cosH))) * 180) / Math.PI;
  const offset = utcOffsetHours !== undefined ? utcOffsetHours : -(date.getTimezoneOffset() / 60);
  const b = (((360 / 365) * (dayOfYear - 81)) * Math.PI) / 180;
  const equationOfTime = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  const solarNoon = 12 + offset - lng / 15 - equationOfTime / 60;
  const riseHour = solarNoon - hourAngle / 15;
  const setHour = solarNoon + hourAngle / 15;
  // Midnight at the place: riseHour and setHour are clock hours at the place.
  const startOfDay = utcMidnight - offset * 3_600_000;

  return {
    sunrise: new Date(startOfDay + Math.round(riseHour * 60) * 60_000),
    sunset: new Date(startOfDay + Math.round(setHour * 60) * 60_000),
  };
}

function getSunTimes(date: Date, lat: number, lng: number, utcOffsetHours?: number): { sunrise: Date; sunset: Date } {
  try {
    const { sunrise, sunset } = getSunriseSunsetTimesForCivilDate(lat, lng, civilDateFor(date, utcOffsetHours));
    if (sunrise && sunset) {
      return { sunrise, sunset };
    }
  } catch {
    // Fall through.
  }

  return getApproxSunTimes(date, lat, lng, utcOffsetHours);
}

export class PanchangCalculator {
  /** `timeZone` is the place's IANA zone; without it the day and the displayed times follow the machine's clock. */
  getPanchang(date: Date, latitude: number, longitude: number, timeZone?: string): Panchang {
    const utcOffsetHours = timeZone ? getUtcOffsetHours(timeZone, date) : undefined;
    const jde = dateToJde(date);
    const t = (jde - 2451545.0) / 36525.0;
    const [deltaPsi] = getNutation(jde);
    const ayanamsha = lahiriAyanamsha(jde);
    const sunLon = normalizeAngle((getSolarApparentLongitude(t) * 180) / Math.PI);
    const moonLon = normalizeAngle(((getMoonPosition(jde).lon + deltaPsi) * 180) / Math.PI);
    const siderealSun = normalizeAngle(sunLon - ayanamsha);
    const siderealMoon = normalizeAngle(moonLon - ayanamsha);
    const elongation = normalizeAngle(moonLon - sunLon);

    const tithiNum = Math.floor(elongation / 12) + 1;
    const paksha = tithiNum <= 15 ? 'shukla' : 'krishna';
    const tithiName = getTithiName(tithiNum, paksha);
    const nakshatraIndex = Math.floor(siderealMoon / (360 / 27)) % 27;
    const yogaIndex = Math.floor(normalizeAngle(siderealSun + siderealMoon) / (360 / 27)) % 27;
    const karanaNum = Math.floor(elongation / 6) + 1;
    const masaIndex = (Math.floor(siderealSun / 30) + 11) % 12;
    const rituIndex = Math.floor(masaIndex / 2);

    const { sunrise, sunset } = getSunTimes(date, latitude, longitude, utcOffsetHours);
    const vratas = this.detectVratas(tithiNum, paksha);
    const festivals = this.detectFestivals(date, tithiNum, paksha, masaIndex);
    const civil = civilDateFor(date, utcOffsetHours);
    const civilIso = `${civil.year}-${String(civil.month).padStart(2, '0')}-${String(civil.day).padStart(2, '0')}`;

    return {
      // The place's date with a timeZone; the UTC date without one (unchanged).
      date: timeZone ? civilIso : date.toISOString().slice(0, 10),
      tithi: `${paksha === 'shukla' ? 'Shukla' : 'Krishna'} ${tithiName}`,
      tithi_number: tithiNum,
      paksha,
      nakshatra: NAKSHATRAS[nakshatraIndex],
      yoga: YOGAS[yogaIndex],
      karana: getKaranaName(karanaNum),
      masa: MASAS[masaIndex],
      ritu: RITUS[rituIndex],
      samvatsara: this.samvatsara(timeZone ? civil.year : date.getFullYear()),
      sunrise: formatShortTime(sunrise, timeZone),
      sunset: formatShortTime(sunset, timeZone),
      vratas,
      festivals,
    };
  }

  getToday(latitude: number, longitude: number, timeZone?: string): Panchang {
    return this.getPanchang(new Date(), latitude, longitude, timeZone);
  }

  getRange(start: Date, days: number, lat: number, lng: number, timeZone?: string): Panchang[] {
    const results: Panchang[] = [];
    for (let i = 0; i < days; i += 1) {
      // Whole days of 24 h: with a timeZone the day is read at the place, so the machine's
      // calendar (setDate) must not decide it.
      const d = timeZone ? new Date(start.getTime() + i * 86_400_000) : new Date(start);
      if (!timeZone) d.setDate(d.getDate() + i);
      results.push(this.getPanchang(d, lat, lng, timeZone));
    }
    return results;
  }

  private detectVratas(tithiNum: number, paksha: 'shukla' | 'krishna'): Vrata[] {
    const vratas: Vrata[] = [];
    const tithiInPaksha = ((tithiNum - 1) % 15) + 1;

    if (tithiInPaksha === 11) {
      vratas.push({
        name: paksha === 'shukla' ? 'Shukla Ekadashi' : 'Krishna Ekadashi',
        type: 'ekadashi',
        deity: 'Vishnu',
        fasting_rules: 'Nirjala (strict) or Phalahari (fruits only). Break fast next day after sunrise during Dwadashi.',
        special_practice: 'Chant Vishnu Sahasranama or Om Namo Bhagavate Vasudevaya',
      });
    }

    if (tithiInPaksha === 13) {
      vratas.push({
        name: 'Pradosh Vrata',
        type: 'pradosh',
        deity: 'Shiva',
        fasting_rules: 'Fast until evening, break after Shiva puja at pradosh kaal (twilight).',
        special_practice: 'Om Namah Shivaya japa, Shiva abhishekam if possible',
      });
    }

    if (tithiInPaksha === 4 && paksha === 'krishna') {
      vratas.push({
        name: 'Sankashti Chaturthi',
        type: 'chaturthi',
        deity: 'Ganesha',
        fasting_rules: 'Fast during the day, break after moonrise.',
        special_practice: 'Ganesh Atharvashirsha, offer durva grass',
      });
    }

    if (tithiInPaksha === 15 && paksha === 'shukla') {
      vratas.push({
        name: 'Purnima',
        type: 'purnima',
        deity: 'Satyanarayan',
        special_practice: 'Satyanarayan Katha, donate food',
      });
    }

    if (tithiInPaksha === 15 && paksha === 'krishna') {
      vratas.push({
        name: 'Amavasya',
        type: 'amavasya',
        deity: 'Pitru',
        special_practice: 'Pitru tarpan, donate to needy',
      });
    }

    return vratas;
  }

  private detectFestivals(date: Date, tithiNum: number, paksha: 'shukla' | 'krishna', masa: number): Festival[] {
    const festivals: Festival[] = [];
    const tithiInPaksha = ((tithiNum - 1) % 15) + 1;

    if (masa === 0 && paksha === 'shukla' && tithiInPaksha === 9) {
      festivals.push({ name: 'Ram Navami', description: 'Birth of Lord Rama', regional: false });
    }
    if (masa === 0 && paksha === 'shukla' && tithiInPaksha === 15) {
      festivals.push({ name: 'Hanuman Jayanti', description: 'Birth of Lord Hanuman', regional: false });
    }
    if (masa === 5 && paksha === 'krishna' && tithiInPaksha === 8) {
      festivals.push({ name: 'Krishna Janmashtami', description: 'Birth of Lord Krishna', regional: false });
    }
    if (masa === 5 && paksha === 'shukla' && tithiInPaksha === 4) {
      festivals.push({ name: 'Ganesh Chaturthi', description: 'Birth of Lord Ganesha', regional: false });
    }
    if (masa === 6 && paksha === 'shukla' && tithiInPaksha >= 1 && tithiInPaksha <= 9) {
      festivals.push({ name: `Navratri Day ${tithiInPaksha}`, description: 'Nine nights of Devi worship', regional: false });
    }
    if (masa === 6 && paksha === 'shukla' && tithiInPaksha === 10) {
      festivals.push({ name: 'Vijayadashami (Dussehra)', description: 'Victory of good over evil', regional: false });
    }
    if (masa === 7 && paksha === 'krishna' && tithiInPaksha === 15) {
      festivals.push({ name: 'Diwali', description: 'Festival of lights', regional: false });
    }
    if ((masa === 10 || masa === 11) && paksha === 'krishna' && tithiInPaksha === 14) {
      festivals.push({ name: 'Maha Shivaratri', description: 'Great night of Shiva', regional: false });
    }
    if (masa === 11 && paksha === 'shukla' && tithiInPaksha === 15) {
      festivals.push({ name: 'Holi', description: 'Festival of colours', regional: false });
    }

    return festivals;
  }

  private samvatsara(year: number): string {
    const samvatsaras = ['Prabhava', 'Vibhava', 'Shukla', 'Pramoda', 'Prajapati', 'Angirasa'];
    return samvatsaras[((year - 2000) % samvatsaras.length + samvatsaras.length) % samvatsaras.length];
  }
}
