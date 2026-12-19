import { createHmac, randomBytes, timingSafeEqual } from 'crypto';
import { MoyenPaiement, StatutTransaction } from '@prisma/client';

/**
 * Contrat commun à tous les opérateurs (Orange Money, Moov Money, Wave ou agrégateur).
 * Pour brancher un vrai opérateur : écrire une classe qui implémente cette interface
 * et l'ajouter dans PaiementsModule. Le reste du code ne change pas.
 */
export interface FournisseurPaiement {
  readonly nom: string;
  /** Demande de paiement envoyée au téléphone du client. */
  initier(demande: { reference: string; montant: number; telephone: string; operateur: MoyenPaiement }): Promise<ReponseFournisseur>;
  /** Interroge l'opérateur quand sa notification n'est pas arrivée (comme checkStatus dans Kaabu). */
  verifier(referenceOperateur: string): Promise<ReponseFournisseur>;
  /** Vérifie que la notification vient bien de l'opérateur. */
  signatureValide(corpsBrut: Buffer, signature: string | undefined): boolean;
  /** Lit la notification de l'opérateur. */
  lireNotification(corps: any): { referenceOperateur: string; statut: StatutTransaction; montant: number };
}

export interface ReponseFournisseur {
  referenceOperateur: string;
  statut: StatutTransaction;
  message: string;
  brut: unknown;
}

export function signer(secret: string, corps: Buffer | string): string {
  return createHmac('sha256', secret).update(corps).digest('hex');
}

/**
 * Simulateur local : aucun argent ne circule. Le paiement est confirmé ou refusé
 * depuis l'écran de paiement (bouton « Simuler »), qui envoie une notification signée
 * exactement comme le ferait un opérateur.
 */
export class FournisseurSimulateur implements FournisseurPaiement {
  readonly nom = 'simulator';

  constructor(private readonly secret: string) {}

  async initier(d: { reference: string; montant: number; telephone: string; operateur: MoyenPaiement }): Promise<ReponseFournisseur> {
    const referenceOperateur = `SIM-${d.operateur}-${randomBytes(6).toString('hex').toUpperCase()}`;
    return {
      referenceOperateur,
      statut: StatutTransaction.EN_ATTENTE,
      message: `Demande de paiement de ${d.montant} FCFA envoyée au ${d.telephone} (simulation)`,
      brut: { simulation: true, referenceOperateur },
    };
  }

  async verifier(referenceOperateur: string): Promise<ReponseFournisseur> {
    return { referenceOperateur, statut: StatutTransaction.EN_ATTENTE, message: 'En attente de confirmation (simulation)', brut: { simulation: true } };
  }

  signatureValide(corpsBrut: Buffer, signature: string | undefined): boolean {
    if (!signature) return false;
    const attendue = Buffer.from(signer(this.secret, corpsBrut));
    const recue = Buffer.from(signature);
    return attendue.length === recue.length && timingSafeEqual(attendue, recue);
  }

  lireNotification(corps: any) {
    return {
      referenceOperateur: String(corps?.referenceOperateur ?? ''),
      statut: corps?.statut === 'SUCCES' ? StatutTransaction.SUCCES : StatutTransaction.ECHEC,
      montant: Number(corps?.montant ?? 0),
    };
  }

  /** Construit la notification signée qu'enverrait un opérateur. */
  notification(referenceOperateur: string, statut: 'SUCCES' | 'ECHEC', montant: number) {
    const corps = JSON.stringify({ referenceOperateur, statut, montant });
    return { corps, signature: signer(this.secret, corps) };
  }
}
