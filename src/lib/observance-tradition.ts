/**
 * Whose days a member is told about: their own tradition's, and the days marked as kept by all. A member who never chose
 * a tradition is told about every day. One rule for the push reminder and the festival e-mail.
 */
export function isObservanceForTradition(
  observanceTradition: string | null | undefined,
  memberTradition: string | null | undefined,
): boolean {
  return !memberTradition || !observanceTradition || observanceTradition === 'all' || observanceTradition === memberTradition;
}
