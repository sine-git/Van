import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { ParametresService } from '../../common/parametres.service';
import { PrismaService } from '../../common/prisma.service';
import { dateLocale, fcfa, formatDate, formatDateHeure, heureLocale } from '../../common/temps';
import { logo } from '../../common/logo';
import { ComptesService } from '../caisse/comptes.service';
import { articles, Champ, CREME, MiseEnPage } from './mise-en-page';

const LIBELLE_MOYEN: Record<string, string> = {
  ESPECES: 'Espèces',
  ORANGE_MONEY: 'Orange Money',
  MOOV_MONEY: 'Moov Money',
  WAVE: 'Wave',
  VIREMENT: 'Virement bancaire',
};

const LIBELLE_NATURE: Record<string, string> = {
  ACOMPTE: 'Acompte',
  SOLDE: 'Solde',
  TOTAL: 'Paiement intégral',
  CAUTION: 'Caution',
  RESTITUTION_CAUTION: 'Restitution de caution',
  REMBOURSEMENT: 'Remboursement',
};

/** Termine le document et renvoie son contenu en mémoire. */
function enBuffer(doc: PDFKit.PDFDocument): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const morceaux: Buffer[] = [];
    doc.on('data', (m) => morceaux.push(m));
    doc.on('end', () => resolve(Buffer.concat(morceaux)));
    doc.on('error', reject);
    doc.end();
  });
}

/** Facture-contrat A4 (modèle de l'établissement) et reçu ticket 80 mm, générés à la demande. */
@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly parametres: ParametresService,
    private readonly comptes: ComptesService,
  ) {}

  /** Facture-contrat A4, toujours générée avec l'état actuel des paiements. */
  async facturePdf(numero: string): Promise<Buffer> {
    const f = await this.prisma.facture.findUnique({
      where: { numero },
      include: {
        avoirs: true,
        reservation: {
          include: {
            client: true,
            zone: true,
            typeEvenement: true,
            creneau: true,
            lignes: { orderBy: { ordre: 'asc' } },
            prestataires: true,
            caution: true,
            cgu: true,
            encaissements: { orderBy: { encaisseLe: 'asc' }, include: { recu: true } },
          },
        },
      },
    });
    if (!f) throw new NotFoundException('Facture introuvable');
    const r = f.reservation;
    const p = await this.parametres.lire();
    const etat = await this.comptes.etat(this.prisma, r.id);

    const nomClient = `${r.client.prenom} ${r.client.nom}`.trim();
    const heure = (d: Date) => heureLocale(d).replace(':', 'h');
    const annulee = f.statut === 'ANNULEE' || r.statut === 'ANNULEE';

    const doc = new PDFDocument({ size: 'A4', margins: { top: 50, bottom: 50, left: 50, right: 50 }, bufferPages: true, info: { Title: `Facture ${f.numero}` } });
    const m = new MiseEnPage(doc);
    m.entete(p.nomEtablissement, "« PLUS QU'UN CADRE, UNE SIGNATURE »", `FACTURE – CONTRAT DE RÉSERVATION${annulee ? ' (ANNULÉE)' : ''}`);

    // Les coordonnées non renseignées dans les paramètres ne sont pas affichées.
    const coordonnees = [
      { libelle: 'Adresse', valeur: p.adresseEtablissement },
      { libelle: 'Téléphone', valeur: p.telephoneEtablissement },
      { libelle: 'RCCM / NIF', valeur: p.rccmEtablissement },
      { libelle: 'E-mail', valeur: p.emailEtablissement },
    ].filter((c) => c.valeur);
    if (coordonnees.length) {
      m.titre("COORDONNÉES DE L'ÉTABLISSEMENT");
      m.champs(coordonnees.reduce<Champ[][]>((l, c, i) => (i % 2 ? l[l.length - 1].push(c) : l.push([c]), l), []), true);
    }

    m.titre('1. INFORMATIONS DE LA FACTURE ET DU CLIENT');
    m.champs([
      [{ libelle: 'N° de facture', valeur: f.numero }, { libelle: "Date d'émission", valeur: formatDate(f.dateEmission) }],
      [{ libelle: 'Date de réservation', valeur: formatDate(r.createdAt) }, { libelle: "Date de l'événement", valeur: formatDate(r.debut) }],
      [{ libelle: 'Nom / Organisation', valeur: nomClient }, { libelle: 'Réservation', valeur: r.reference }],
      [{ libelle: 'Téléphone', valeur: r.client.telephone }, ...(r.client.email ? [{ libelle: 'E-mail', valeur: r.client.email }] : [])],
      [{ libelle: "Nature de l'événement", valeur: `${r.typeEvenement.nom}${r.creneau ? ` – ${r.creneau.libelle}` : ''}${r.libelleEvenement ? ` (${r.libelleEvenement})` : ''}` }],
    ]);

    m.titre('2. ESPACE, CAPACITÉ ET HORAIRES');
    const minutes = Math.round((r.finPrevue.getTime() - r.debut.getTime()) / 60_000);
    const duree = `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`;
    const lendemain = dateLocale(r.finPrevue) !== dateLocale(r.debut) ? ` (le ${formatDate(r.finPrevue)})` : '';
    m.champs([
      [{ libelle: 'Espace / partie concernée', valeur: r.zone?.nom ?? 'Non spécifié' }, { libelle: "Nombre d'invités autorisé", valeur: String(r.nbPersonnes) }],
      [{ libelle: 'Heure de début', valeur: heure(r.debut) }, { libelle: 'Heure de fin', valeur: heure(r.finPrevue) + lendemain }],
      [{ libelle: 'Durée de location', valeur: `${duree}${r.heuresSup ? `, dont ${r.heuresSup} h supplémentaire${r.heuresSup > 1 ? 's' : ''}` : ''}` }],
    ]);

    // Une option « sur devis » est enregistrée à 0 FCFA : son prix reste à convenir.
    const surDevis = (l: { type: string; montant: number }) => l.type === 'OPTION' && l.montant === 0;
    const prestations = r.lignes.filter((l) => l.type !== 'REMISE');
    const remise = r.lignes.filter((l) => l.type === 'REMISE').reduce((t, l) => t + l.montant, 0);
    m.titre('3. DÉSIGNATION ET DÉTAIL DES PRESTATIONS');
    m.tableau(['Désignation', 'Quantité × prix unitaire', 'Montant'], [0.5, 0.28, 0.22], [
      ...prestations.map((l) => ({ cellules: [l.libelle, surDevis(l) ? '' : `${l.quantite} × ${fcfa(l.prixUnitaire)}`, surDevis(l) ? 'Sur devis' : fcfa(l.montant)] })),
      { cellules: ['TOTAL BRUT', '', fcfa(r.totalFige - remise)], gras: true, fond: '#F7F1F1' },
      { cellules: ['Remise appliquée', '', fcfa(remise)], gras: true },
      { cellules: ['TOTAL NET À PAYER', '', fcfa(r.totalFige)], gras: true, fond: CREME },
    ]);

    m.titre('4. PRESTATIONS INCLUSES ET NON INCLUSES');
    m.puces('Prestations incluses dans le prix :', prestations.filter((l) => !surDevis(l)).map((l) => l.libelle));
    m.puces('Prestations non incluses / options :', [
      ...prestations.filter(surDevis).map((l) => l.libelle),
      ...r.prestataires.map((x) => `${x.type === 'TRAITEUR' ? 'Traiteur' : 'Décorateur'} externe choisi par le client : ${x.nom} (${x.telephone})`),
      `Heure supplémentaire au-delà de la fin prévue : ${fcfa(p.heureSupPrix)} par heure entamée`,
    ]);

    const paiements = r.encaissements.filter((e) => e.nature !== 'CAUTION' && e.nature !== 'RESTITUTION_CAUTION');
    m.titre('5. CONDITIONS DE RÈGLEMENT', 24 * (2 + f.avoirs.length) + 34 * paiements.length);
    m.champs([
      [{ libelle: 'Montant total net', valeur: fcfa(r.totalFige) }, { libelle: 'Montant réglé', valeur: fcfa(etat.montantPaye) }],
      [
        { libelle: 'Reliquat à payer', valeur: annulee ? 'Sans objet (réservation annulée)' : fcfa(etat.soldeRestant) },
        { libelle: 'Date limite de paiement', valeur: annulee ? 'Sans objet' : etat.soldeRestant > 0 ? formatDateHeure(r.dateLimiteSolde) : 'Facture soldée' },
      ],
      ...paiements.map((e) => [
        { libelle: LIBELLE_NATURE[e.nature], valeur: `${fcfa(e.montant)} le ${formatDate(e.encaisseLe)} – ${LIBELLE_MOYEN[e.moyen]}` },
        { libelle: 'Référence / reçu', valeur: e.recu?.numero ?? e.referenceExterne ?? '–' },
      ]),
      ...f.avoirs.map((a) => [{ libelle: `Avoir ${a.numero}`, valeur: fcfa(a.montant) }]),
    ]);

    // Les conditions imprimées sont celles que le client a acceptées, dans leur version d'origine.
    m.titre('6. CONDITIONS GÉNÉRALES DE LOCATION');
    for (const a of articles(r.cgu.texte)) m.paragraphe(a.corps, a.titre);
    m.paragraphe(`Version ${r.cgu.version}, acceptée par le client le ${formatDateHeure(r.cguAccepteesLe)}.`);

    m.titre('7. NOTES ET MESSAGES IMPORTANTS');
    if (r.notes.trim()) m.paragraphe(r.notes.trim(), 'Précisions du client : ');
    if (r.caution) {
      const statut = { DUE: 'à verser', ENCAISSEE: 'encaissée', RESTITUEE: 'restituée', RETENUE_PARTIELLE: 'restituée en partie', RETENUE_TOTALE: 'retenue' }[r.caution.statut];
      const retenue = r.caution.montantRetenu ? `, retenue de ${fcfa(r.caution.montantRetenu)} (${r.caution.motifRetenue})` : '';
      m.paragraphe(`${fcfa(r.caution.montant)} – ${statut}${retenue}. Non incluse dans le total.`, 'Caution prestataires externes : ');
    }
    if (r.prestataires.length && r.prestataires.every((x) => x.engagementAccepte)) {
      m.paragraphe('tenue HAWA DJEMAN obligatoire et aucune publicité sur place – engagement accepté.', 'Prestataires externes : ');
    }
    m.paragraphe(
      r.droitImage ? "le client autorise HAWA DJEMAN à filmer et photographier l'événement pour sa communication." : "le client n'autorise pas l'utilisation d'images de son événement.",
      "Droit à l'image : ",
    );
    m.encadre(
      "IMPORTANT – Toute remise, gratuité, prestation supplémentaire, modification d'horaire ou autorisation exceptionnelle doit être écrite dans cette rubrique et validée par la direction. Les échanges verbaux ne modifient pas le présent contrat. En cas de contradiction, les conditions particulières datées et signées par les deux parties doivent être examinées avec le présent document.",
    );

    m.titre('8. ACCEPTATION ET SIGNATURES', 230);
    m.paragraphe(
      "Je soussigné(e), client ou représentant dûment habilité, reconnais avoir vérifié les informations de la facture, pris connaissance des prestations incluses et non incluses, du nombre d'invités, des horaires, des modalités de paiement et des conditions générales. Je reconnais avoir reçu ou pouvoir demander un exemplaire du présent document et m'engage à respecter les règles d'utilisation des installations.",
    );
    m.espace(6);
    m.paragraphe('Fait à : ....................................................   Le : ....................................................');
    m.espace(4);
    m.signatures(
      { titre: `POUR ${p.nomEtablissement}`, champs: ['Nom : ........................................', 'Fonction : ...................................'], mention: 'Signature et cachet' },
      { titre: 'POUR LE CLIENT', champs: [`Nom : ${nomClient}`, `Téléphone : ${r.client.telephone}`], mention: 'Signature précédée de « Lu et approuvé »' },
    );
    m.espace(10);
    m.paragraphe("un exemplaire signé par chaque partie, accompagné du justificatif de l'avance et des éventuels paiements complémentaires.", 'À conserver : ');

    m.piedsDePage(`${p.nomEtablissement}  •  Document de réservation  •  ${f.numero}`);
    const pdf = await enBuffer(doc);
    this.logger.log(`Facture ${f.numero} générée (${Math.round(pdf.length / 1024)} Ko)`);
    return pdf;
  }

  /** Reçu au format ticket de caisse (80 mm). */
  async recuPdf(numero: string): Promise<Buffer> {
    const recu = await this.prisma.recu.findUnique({
      where: { numero },
      include: {
        encaissement: {
          include: {
            encaissePar: { select: { nom: true } },
            reservation: { include: { client: true, zone: true, typeEvenement: true, facture: true } },
          },
        },
      },
    });
    if (!recu) throw new NotFoundException('Reçu introuvable');
    const e = recu.encaissement;
    const r = e.reservation;
    const p = await this.parametres.lire();
    const etat = await this.comptes.etat(this.prisma, r.id);

    // Ticket 80 mm (≈ 226 points), hauteur suffisante pour le contenu.
    const marque = logo('noir');
    const doc = new PDFDocument({ size: [226, marque ? 510 : 440], margins: { top: 14, bottom: 14, left: 12, right: 12 }, info: { Title: `Reçu ${recu.numero}` } });
    const w = 202;
    const centre = (t: string, taille = 8.5, gras = false) => doc.font(gras ? 'Helvetica-Bold' : 'Helvetica').fontSize(taille).text(t, 12, doc.y, { width: w, align: 'center' });
    const ligne = (lib: string, val: string, gras = false) => {
      const y = doc.y;
      doc.font(gras ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5).text(lib, 12, y, { width: w * 0.5 });
      const yApres = doc.y;
      doc.text(val, 12 + w * 0.5, y, { width: w * 0.5, align: 'right' });
      doc.y = Math.max(yApres, doc.y);
    };
    const tirets = () => {
      doc.moveDown(0.3);
      doc.moveTo(12, doc.y).lineTo(12 + w, doc.y).dash(2, { space: 2 }).strokeColor('#000').stroke().undash();
      doc.moveDown(0.4);
    };

    doc.fillColor('#000');
    if (marque) {
      // Logo noir (imprimante thermique) : il porte déjà le nom de l'établissement.
      doc.image(marque, 12 + (w - 64) / 2, doc.y, { width: 64 });
      doc.y += 64 * (407 / 372) + 6;
    } else {
      centre(p.nomEtablissement, 11, true);
    }
    if (p.adresseEtablissement) centre(p.adresseEtablissement, 7.5);
    if (p.telephoneEtablissement) centre(p.telephoneEtablissement, 7.5);
    tirets();
    centre(recu.type === 'ENCAISSEMENT' ? 'REÇU DE PAIEMENT' : recu.type === 'CAUTION' ? 'REÇU DE CAUTION' : recu.type === 'RESTITUTION' ? 'RESTITUTION DE CAUTION' : 'REMBOURSEMENT', 10, true);
    centre(recu.numero, 8.5);
    centre(formatDateHeure(recu.emisLe), 8);
    tirets();
    ligne('Client', `${r.client.prenom} ${r.client.nom}`);
    ligne('Téléphone', r.client.telephone);
    ligne('Réservation', r.reference);
    if (r.facture) ligne('Facture', r.facture.numero);
    ligne('Événement', r.typeEvenement.nom);
    ligne('Zone', r.zone?.nom ?? '—');
    ligne('Date', formatDateHeure(r.debut));
    tirets();
    ligne(LIBELLE_NATURE[e.nature], fcfa(Math.abs(e.montant)), true);
    ligne('Moyen', LIBELLE_MOYEN[e.moyen]);
    if (e.telephonePayeur) ligne('Payé depuis', e.telephonePayeur);
    if (e.referenceExterne) ligne('Référence', e.referenceExterne);
    if (e.commentaire) ligne('Note', e.commentaire);
    tirets();
    ligne('Total réservation', fcfa(r.totalFige));
    ligne('Total payé', fcfa(etat.montantPaye));
    ligne('Reste à payer', fcfa(etat.soldeRestant), true);
    tirets();
    if (e.encaissePar) centre(`Encaissé par ${e.encaissePar.nom}`, 7.5);
    centre('Merci de votre confiance', 8, true);
    const pdf = await enBuffer(doc);
    this.logger.log(`Reçu ${recu.numero} généré (${Math.round(pdf.length / 1024)} Ko)`);
    return pdf;
  }
}
