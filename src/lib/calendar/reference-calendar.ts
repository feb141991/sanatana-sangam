import { ONLY_MAIN_READING } from './own-reading';
import { whereCalculationPlace } from './response-location';

/**
 * Every stored place keeps its own rows of the same festivals, and any visitor's calculation can add a town. A read that
 * asks for a few upcoming observances without choosing a place gets whichever rows sort first: another city's date, or one
 * festival several times over. A read with no viewer place uses the reference calendar, and only its published rows.
 *
 * Where Smartas and Vaishnavas keep different days it gives the main one (own-reading.ts). A job that then picks a day
 * for each person asks for both.
 */
export function whereReferenceCalendar<Q>(query: Q, readings: 'main' | 'both' = 'main'): Q {
  const published = (query as any)
    // The default profile, as in request-profile.ts.
    .eq('calendar_profile', 'legacy-ujjain')
    .eq('publication_status', 'published');
  const place = whereCalculationPlace(published, null);
  return (readings === 'both' ? place : place.or(ONLY_MAIN_READING)) as Q;
}
