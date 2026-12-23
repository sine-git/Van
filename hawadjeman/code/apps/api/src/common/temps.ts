/**
 * Gestion des dates et heures locales de l'établissement.
 * Bamako est en UTC+0 toute l'année ; le décalage reste réglable (TZ_OFFSET_MINUTES)
 * pour ne rien coder en dur.
 */
const MINUTE = 60_000;
export const HEURE = 60 * MINUTE;

/** Décalage local par rapport à UTC, en minutes. */
export function decalageMinutes(): number {
  return Number(process.env.TZ_OFFSET_MINUTES ?? 0);
}

const RE_DATE = /^\d{4}-\d{2}-\d{2}$/;
const RE_HEURE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Vrai si « YYYY-MM-DD » désigne un jour qui existe (refuse le 31 février). */
export function estDateValide(date: string): boolean {
  if (!RE_DATE.test(date)) return false;
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** Vrai si « HH:mm » est une heure valide. */
export function estHeureValide(heure: string): boolean {
  return RE_HEURE.test(heure);
}

/** Instant correspondant à une date et une heure locales. */
export function instantLocal(date: string, heure: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  const [h, mi] = heure.split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, h, mi) - decalageMinutes() * MINUTE);
}

/** Prochaine occurrence de `heure` strictement après `apres` (ex. fin à 00:00 = lendemain). */
export function prochaineOccurrence(apres: Date, heure: string): Date {
  let t = instantLocal(dateLocale(apres), heure);
  while (t.getTime() <= apres.getTime()) t = new Date(t.getTime() + 24 * HEURE);
  return t;
}

/** Date locale "YYYY-MM-DD" d'un instant. */
export function dateLocale(instant: Date): string {
  const local = new Date(instant.getTime() + decalageMinutes() * MINUTE);
  return local.toISOString().slice(0, 10);
}

/** Heure locale "HH:mm" d'un instant. */
export function heureLocale(instant: Date): string {
  const local = new Date(instant.getTime() + decalageMinutes() * MINUTE);
  return local.toISOString().slice(11, 16);
}

/** "09:30" → 570, pour comparer deux heures. */
export function minutesDepuisMinuit(heure: string): number {
  const [h, m] = heure.split(':').map(Number);
  return h * 60 + m;
}

/** Début et fin (exclue) d'une journée locale. */
export function bornesJour(date: string): { debut: Date; fin: Date } {
  const debut = instantLocal(date, '00:00');
  return { debut, fin: new Date(debut.getTime() + 24 * HEURE) };
}

/** Ajoute (ou retire, si négatif) des heures. */
export function ajouterHeures(instant: Date, heures: number): Date {
  return new Date(instant.getTime() + heures * HEURE);
}

/** Ajoute (ou retire, si négatif) des minutes. */
export function ajouterMinutes(instant: Date, minutes: number): Date {
  return new Date(instant.getTime() + minutes * MINUTE);
}

/** Heures entamées entre deux instants (0 si b ≤ a). */
export function heuresEntamees(a: Date, b: Date): number {
  const diff = b.getTime() - a.getTime();
  return diff <= 0 ? 0 : Math.ceil(diff / HEURE);
}

/** "12 janvier 2027 à 19h00" */
export function formatDateHeure(instant: Date): string {
  const local = new Date(instant.getTime() + decalageMinutes() * MINUTE);
  const date = local.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return `${date} à ${heureLocale(instant).replace(':', 'h')}`;
}

/** "12/01/2027" */
export function formatDate(instant: Date): string {
  const local = new Date(instant.getTime() + decalageMinutes() * MINUTE);
  return local.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
}

/** 250000 → "250 000 FCFA" (espaces simples, compatibles avec les polices PDF). */
export function fcfa(montant: number): string {
  const signe = montant < 0 ? '-' : '';
  const s = Math.abs(Math.round(montant)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${signe}${s} FCFA`;
}
