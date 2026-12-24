import { whereCalculationPlace } from './response-location';

/**
 * Every stored place keeps its own rows of the same festivals, and any visitor's calculation can add a town. A read that
 * asks for a few upcoming observances without choosing a place gets whichever rows sort first: another city's date, or one
 * festival several times over. A read with no viewer place uses the reference calendar, and only its published rows.
 */
export function whereReferenceCalendar<Q>(query: Q): Q {
  const published = (query as any)
    // The default profile, as in request-profile.ts.
    .eq('calendar_profile', 'legacy-ujjain')
    .eq('publication_status', 'published');
  return whereCalculationPlace(published, null) as Q;
}
