import { Pipe, PipeTransform } from '@angular/core';
import { MoyenPaiement, NatureEncaissement, StatutCaution, StatutReservation } from './models';

/** Bamako = UTC+0 : les heures affichées sont celles de l'établissement, quel que soit l'appareil. */
const FUSEAU = 'Africa/Abidjan';

export function fcfa(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—';
  return `${Math.round(n).toLocaleString('fr-FR').replace(/ | /g, ' ')} FCFA`;
}

export function dateCourte(iso: string | Date): string {
  return new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: FUSEAU });
}

export function dateLongue(iso: string | Date): string {
  return new Date(iso).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: FUSEAU });
}

export function heure(iso: string | Date): string {
  return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: FUSEAU }).replace(':', 'h');
}

/** Date locale "AAAA-MM-JJ" (pour les champs date). */
export function jourIso(d: Date = new Date()): string {
  return new Date(d.getTime()).toLocaleDateString('en-CA', { timeZone: FUSEAU });
}

export function ajouterJours(jour: string, n: number): string {
  const d = new Date(`${jour}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const LIBELLE_STATUT: Record<StatutReservation, string> = {
  EN_COURS_PAIEMENT: 'Paiement en cours',
  ATTENTE_VIREMENT: 'Attente virement',
  ACOMPTE_VERSE: 'Acompte versé',
  CONFIRMEE: 'Confirmée',
  TERMINEE: 'Terminée',
  ANNULEE: 'Annulée',
};

export const LIBELLE_MOYEN: Record<MoyenPaiement, string> = {
  ESPECES: 'Espèces',
  ORANGE_MONEY: 'Orange Money',
  MOOV_MONEY: 'Moov Money',
  WAVE: 'Wave',
  VIREMENT: 'Virement',
};

export const LIBELLE_NATURE: Record<NatureEncaissement, string> = {
  ACOMPTE: 'Acompte',
  SOLDE: 'Solde',
  TOTAL: 'Paiement intégral',
  CAUTION: 'Caution',
  RESTITUTION_CAUTION: 'Restitution caution',
  REMBOURSEMENT: 'Remboursement',
};

export const LIBELLE_CAUTION: Record<StatutCaution, string> = {
  DUE: 'À encaisser',
  ENCAISSEE: 'Encaissée',
  RESTITUEE: 'Restituée',
  RETENUE_PARTIELLE: 'Restituée en partie',
  RETENUE_TOTALE: 'Retenue',
};

export const MOYENS: MoyenPaiement[] = ['ESPECES', 'ORANGE_MONEY', 'MOOV_MONEY', 'WAVE', 'VIREMENT'];

/** Moyens pour lesquels la caissière saisit le numéro qui a payé (même règle que l'API). */
export function numeroPayeurRequis(moyen: MoyenPaiement): boolean {
  return moyen === 'ORANGE_MONEY' || moyen === 'MOOV_MONEY' || moyen === 'WAVE';
}

@Pipe({ name: 'fcfa', standalone: true })
export class FcfaPipe implements PipeTransform {
  transform(n: number | null | undefined) { return fcfa(n); }
}

@Pipe({ name: 'dateCourte', standalone: true })
export class DateCourtePipe implements PipeTransform {
  transform(v: string | Date | null | undefined) { return v ? dateCourte(v) : '—'; }
}

@Pipe({ name: 'dateLongue', standalone: true })
export class DateLonguePipe implements PipeTransform {
  transform(v: string | Date | null | undefined) { return v ? dateLongue(v) : '—'; }
}

@Pipe({ name: 'heure', standalone: true })
export class HeurePipe implements PipeTransform {
  transform(v: string | Date | null | undefined) { return v ? heure(v) : '—'; }
}

@Pipe({ name: 'libelle', standalone: true })
export class LibellePipe implements PipeTransform {
  transform(v: string | null | undefined, table: 'statut' | 'moyen' | 'nature' | 'caution') {
    if (!v) return '—';
    const t: Record<string, Record<string, string>> = { statut: LIBELLE_STATUT, moyen: LIBELLE_MOYEN, nature: LIBELLE_NATURE, caution: LIBELLE_CAUTION };
    return t[table][v] ?? v;
  }
}

export const PIPES = [FcfaPipe, DateCourtePipe, DateLonguePipe, HeurePipe, LibellePipe] as const;

/** Ouvre un PDF reçu en blob dans un nouvel onglet (pour l'impression). */
export function ouvrirBlob(blob: Blob) {
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank');
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
