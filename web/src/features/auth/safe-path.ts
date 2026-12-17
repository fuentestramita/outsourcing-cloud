/**
 * Path to return to after login. Only paths inside this app are accepted: never a full URL or a
 * protocol-relative one (CLAUDE.md §6 rule 5).
 */
export function rutaSegura(value: unknown): string {
  if (typeof value !== 'string') return '/';
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '/';
  if (value === '/login' || value.startsWith('/login?')) return '/';
  return value;
}
