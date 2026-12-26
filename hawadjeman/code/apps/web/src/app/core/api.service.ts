import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  Catalogue,
  ClientSaisi,
  DemandeReservation,
  Devis,
  DisponibiliteZone,
  EmplacementMedia,
  FicheClient,
  Media,
  MoyenPaiement,
  PlanningLigne,
  Reservation,
  ReservationListe,
  SessionCaisse,
  Site,
  SuiviPublic,
  Transaction,
  Utilisateur,
} from './models';

/** Message lisible à partir d'une erreur de l'API. */
export function messageErreur(e: unknown): string {
  if (e instanceof HttpErrorResponse) {
    if (e.status === 0) return 'Serveur injoignable : vérifiez votre connexion internet.';
    return e.error?.message || `Erreur ${e.status}`;
  }
  return 'Erreur inattendue';
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  /** Même adresse que le site : en développement, le serveur Angular relaie /api et /media vers l'API (proxy.conf.json). */
  readonly base = '/api/v1';

  constructor(private readonly http: HttpClient) {}

  // ───── Public
  site() { return this.http.get<Site>(`${this.base}/public/site`); }
  catalogue() { return this.http.get<Catalogue>(`${this.base}/public/catalogue`); }
  disponibilites(date: string) { return this.http.get<DisponibiliteZone[]>(`${this.base}/public/disponibilites`, { params: { date } }); }
  devisPublic(d: DemandeReservation) { return this.http.post<Devis>(`${this.base}/public/devis`, d); }
  reserverEnLigne(d: DemandeReservation & { client: ClientSaisi; droitImage: boolean; cguAcceptees: boolean; notes?: string; mode: 'MOBILE_MONEY' | 'VIREMENT' }) {
    return this.http.post<{ id: string; reference: string; statut: string; total: number; caution: number; expireLe: string }>(`${this.base}/public/reservations`, d);
  }
  suivi(id: string) { return this.http.get<SuiviPublic>(`${this.base}/public/reservations/${id}`); }
  payer(reservationId: string, operateur: MoyenPaiement, telephone: string, cle: string) {
    return this.http.post<Transaction>(`${this.base}/public/paiements/reservations/${reservationId}`, { operateur, telephone }, { headers: { 'Idempotency-Key': cle } });
  }
  transaction(id: string) { return this.http.get<Transaction>(`${this.base}/public/paiements/transactions/${id}`); }
  simuler(id: string, statut: 'SUCCES' | 'ECHEC') { return this.http.post<Transaction>(`${this.base}/public/paiements/transactions/${id}/simulation`, { statut }); }
  urlFacturePublique(reservationId: string) { return `${this.base}/public/reservations/${reservationId}/facture`; }

  // ───── Espace client
  codeClient(telephone: string) { return this.http.post<{ message: string }>(`${this.base}/public/espace-client/code`, { telephone }); }
  connexionClient(telephone: string, code: string) {
    return this.http.post<{ jeton: string; client: { prenom: string; nom: string; telephone: string } }>(`${this.base}/public/espace-client/connexion`, { telephone, code });
  }
  mesReservations() { return this.http.get<any[]>(`${this.base}/public/espace-client/reservations`); }
  maFacture(numero: string) { return this.http.get(`${this.base}/public/espace-client/factures/${numero}`, { responseType: 'blob' }); }

  // ───── Personnel
  connexion(identifiant: string, motDePasse: string) {
    return this.http.post<{ jeton: string; utilisateur: Utilisateur }>(`${this.base}/auth/connexion`, { identifiant, motDePasse });
  }
  cataloguePersonnel() { return this.http.get<Catalogue>(`${this.base}/catalogue`); }
  ficheClient(telephone: string) { return this.http.get<FicheClient>(`${this.base}/guichet/clients/${encodeURIComponent(telephone)}`); }
  devisGuichet(d: DemandeReservation) { return this.http.post<Devis>(`${this.base}/guichet/devis`, d); }
  reserverGuichet(d: any) { return this.http.post<Reservation>(`${this.base}/guichet/reservations`, d); }
  /** Liste des réservations filtrée, en PDF, Excel ou Word. */
  exporterReservations(format: 'pdf' | 'xlsx' | 'docx', f: { du?: string; au?: string; statut?: string; q?: string }) {
    let params = new HttpParams();
    Object.entries(f).forEach(([k, v]) => { if (v) params = params.set(k, v); });
    return this.http.get(`${this.base}/reservations/export.${format}`, { params, responseType: 'blob' });
  }
  reservations(f: { du?: string; au?: string; statut?: string; q?: string } = {}) {
    let params = new HttpParams();
    Object.entries(f).forEach(([k, v]) => { if (v) params = params.set(k, v); });
    return this.http.get<ReservationListe[]>(`${this.base}/reservations`, { params });
  }
  aPercevoir() { return this.http.get<ReservationListe[]>(`${this.base}/reservations/a-percevoir`); }
  reservation(id: string) { return this.http.get<Reservation>(`${this.base}/reservations/${id}`); }
  planning(du: string, au: string) { return this.http.get<PlanningLigne[]>(`${this.base}/planning`, { params: { du, au } }); }
  encaisser(id: string, d: { nature: string; moyen: MoyenPaiement; montant: number; referenceExterne?: string; telephonePayeur?: string; commentaire?: string }) {
    return this.http.post<Reservation>(`${this.base}/reservations/${id}/encaissements`, d);
  }
  restituerCaution(id: string, d: { montantRetenu: number; motif?: string; moyen: MoyenPaiement }) {
    return this.http.post<Reservation>(`${this.base}/reservations/${id}/caution/restitution`, d);
  }
  annuler(id: string, motif: string, compterPourClient: boolean) {
    return this.http.post<Reservation>(`${this.base}/admin/reservations/${id}/annulation`, { motif, compterPourClient });
  }
  rembourser(id: string, d: { montant: number; moyen: MoyenPaiement; motif: string }) {
    return this.http.post<Reservation>(`${this.base}/admin/reservations/${id}/remboursement`, d);
  }
  remise(id: string, d: { montant: number; motif: string }) { return this.http.post<Reservation>(`${this.base}/admin/reservations/${id}/remise`, d); }
  pdf(chemin: 'factures' | 'recus', numero: string) { return this.http.get(`${this.base}/${chemin}/${numero}/pdf`, { responseType: 'blob' }); }

  sessionCaisse() { return this.http.get<SessionCaisse | null>(`${this.base}/caisse/session`); }
  ouvrirCaisse(fondInitial: number) { return this.http.post<SessionCaisse>(`${this.base}/caisse/session/ouverture`, { fondInitial }); }
  cloturerCaisse(especesComptees: number, commentaire?: string) { return this.http.post<SessionCaisse>(`${this.base}/caisse/session/cloture`, { especesComptees, commentaire }); }
  sessionsCaisse(du?: string, au?: string) {
    let params = new HttpParams();
    if (du) params = params.set('du', du);
    if (au) params = params.set('au', au);
    return this.http.get<any[]>(`${this.base}/admin/caisse/sessions`, { params });
  }
  session(id: string) { return this.http.get<SessionCaisse>(`${this.base}/caisse/sessions/${id}`); }

  // ───── Administration
  catalogueAdmin() { return this.http.get<Catalogue>(`${this.base}/admin/catalogue`); }
  enregistrer(ressource: 'zones' | 'types' | 'creneaux' | 'formules' | 'options', corps: any, id?: string): Observable<any> {
    return id ? this.http.patch(`${this.base}/admin/${ressource}/${id}`, corps) : this.http.post(`${this.base}/admin/${ressource}`, corps);
  }
  nouveauTarif(corps: any) { return this.http.post(`${this.base}/admin/tarifs`, corps); }
  parametres() { return this.http.get<{ cle: string; valeur: string; description: string }[]>(`${this.base}/admin/parametres`); }
  majParametres(valeurs: { cle: string; valeur: string }[]) { return this.http.put<{ cle: string; valeur: string; description: string }[]>(`${this.base}/admin/parametres`, { valeurs }); }
  fermetures() { return this.http.get<any[]>(`${this.base}/fermetures`); }
  creerFermeture(corps: any) { return this.http.post(`${this.base}/admin/fermetures`, corps); }
  supprimerFermeture(id: string) { return this.http.delete(`${this.base}/admin/fermetures/${id}`); }
  nouvellesCgu(texte: string, texteDroitImage: string) { return this.http.post(`${this.base}/admin/cgu`, { texte, texteDroitImage }); }

  medias(emplacement?: EmplacementMedia) {
    return this.http.get<Media[]>(`${this.base}/admin/medias`, emplacement ? { params: { emplacement } } : {});
  }
  televerser(fichier: File, meta: { emplacement: EmplacementMedia; zoneId?: string; typeEvenementId?: string; texteAlt?: string; legende?: string }) {
    const f = new FormData();
    f.append('fichier', fichier);
    Object.entries(meta).forEach(([k, v]) => { if (v) f.append(k, v); });
    return this.http.post<Media>(`${this.base}/admin/medias`, f, { reportProgress: true, observe: 'events' });
  }
  modifierMedia(id: string, d: Partial<Pick<Media, 'texteAlt' | 'legende' | 'actif'>>) { return this.http.patch<Media>(`${this.base}/admin/medias/${id}`, d); }
  ordreMedias(ids: string[]) { return this.http.put(`${this.base}/admin/medias/ordre`, { ids }); }
  supprimerMedia(id: string) { return this.http.delete(`${this.base}/admin/medias/${id}`); }
  majTextesSite(d: Record<string, string>) { return this.http.patch<Site>(`${this.base}/admin/site`, d); }

  utilisateurs() { return this.http.get<Utilisateur[]>(`${this.base}/admin/utilisateurs`); }
  creerUtilisateur(d: any) { return this.http.post<Utilisateur>(`${this.base}/admin/utilisateurs`, d); }
  modifierUtilisateur(id: string, d: any) { return this.http.patch<Utilisateur>(`${this.base}/admin/utilisateurs/${id}`, d); }

  tableauDeBord(du?: string, au?: string) {
    let params = new HttpParams();
    if (du) params = params.set('du', du);
    if (au) params = params.set('au', au);
    return this.http.get<any>(`${this.base}/admin/tableau-de-bord`, { params });
  }
  exportExcel(du?: string, au?: string) {
    let params = new HttpParams();
    if (du) params = params.set('du', du);
    if (au) params = params.set('au', au);
    return this.http.get(`${this.base}/admin/exports/reservations.xlsx`, { params, responseType: 'blob' });
  }
  journal() { return this.http.get<any[]>(`${this.base}/admin/journal`); }
}
