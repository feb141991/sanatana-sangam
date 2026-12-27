/**
 * Dates the founder set, for every place, over what the rules give. Two only (24 December 2026): the day after Holika
 * Dahan and the day after Diwali, as most calendars print them. The rules give 23 March 2027 and 19 October 2028. Other
 * years follow the rules. A day linked to one of these names (Jain New Year) moves with it.
 */
export const FOUNDER_DATES: Record<string, string> = {
  'rangwali-holi:2027': '2027-03-22',
  'govardhan-puja:2028': '2028-10-18',
};

export const founderDate = (slug: string, date: string) => FOUNDER_DATES[`${slug}:${date.slice(0, 4)}`] ?? date;
