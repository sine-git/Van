import { Injectable, NotFoundException } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { existsSync } from 'fs';
import { join } from 'path';
import { ParametresService } from '../../common/parametres.service';
import { PrismaService } from '../../common/prisma.service';
import { fcfa, formatDate, formatDateHeure, heureLocale } from '../../common/temps';
import { ComptesService } from '../caisse/comptes.service';

const VERT = '#06251F';
const OR = '#9C7D36';
const GRIS = '#5B6D67';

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

function enBuffer(doc: PDFKit.PDFDocument): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const morceaux: Buffer[] = [];
    doc.on('data', (m) => morceaux.push(m));
    doc.on('end', () => resolve(Buffer.concat(morceaux)));
    doc.on('error', reject);
    doc.end();
  });
}

/** Facture A4 et reçu ticket 80 mm, générés à la demande. */
@Injectable()
export class DocumentsService {
  private readonly logo = join(process.cwd(), 'assets', 'logo.png');

  constructor(
    private readonly prisma: PrismaService,
    private readonly parametres: ParametresService,
    private readonly comptes: ComptesService,
  ) {}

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

    const doc = new PDFDocument({ size: 'A4', margin: 45, info: { Title: `Facture ${f.numero}` } });
    const largeur = doc.page.width - 90;

    // En-tête
    if (existsSync(this.logo)) doc.image(this.logo, 45, 40, { height: 55 });
    doc.fillColor(VERT).font('Helvetica-Bold').fontSize(16).text(p.nomEtablissement, 45, 45, { align: 'right' });
    doc.font('Helvetica').fontSize(9).fillColor(GRIS).text([p.adresseEtablissement, p.telephoneEtablissement].filter(Boolean).join(' • '), { align: 'right' });
    doc.y = Math.max(doc.y + 10, 108);
    doc.fillColor(VERT).font('Helvetica-Bold').fontSize(20).text(f.statut === 'ANNULEE' ? 'FACTURE (ANNULÉE)' : 'FACTURE', 45);
    doc.moveTo(45, doc.y + 4).lineTo(45 + largeur, doc.y + 4).strokeColor(OR).lineWidth(1.5).stroke();
    doc.moveDown(1);

    // Informations facture / client
    const y0 = doc.y;
    const info = (lib: string, val: string, x: number) => {
      doc.font('Helvetica').fontSize(9).fillColor(GRIS).text(lib, x, doc.y, { continued: true }).font('Helvetica-Bold').fillColor('#1A2421').text(` ${val}`);
    };
    doc.y = y0;
    info('N° de facture :', f.numero, 45);
    info("Date d'émission :", formatDate(f.dateEmission), 45);
    info('Date de réservation :', formatDate(r.createdAt), 45);
    info("Date de l'événement :", formatDate(r.debut), 45);
    info('Heure de début :', heureLocale(r.debut).replace(':', 'h'), 45);
    info('Heure de fin :', heureLocale(r.finPrevue).replace(':', 'h'), 45);
    info('Réservation :', r.reference, 45);
    const yFin = doc.y;
    doc.y = y0;
    info('Client :', `${r.client.prenom} ${r.client.nom}`, 320);
    info('Téléphone :', r.client.telephone, 320);
    info('Événement :', `${r.typeEvenement.nom}${r.creneau ? ` — ${r.creneau.libelle}` : ''}${r.libelleEvenement ? ` (${r.libelleEvenement})` : ''}`, 320);
    info('Zone :', r.zone?.nom ?? 'Non spécifiée', 320);
    info('Personnes :', String(r.nbPersonnes), 320);
    doc.y = Math.max(yFin, doc.y) + 15;

    // Lignes
    const colonnes = [
      { titre: 'Désignation', x: 45, l: 255, align: 'left' as const },
      { titre: 'Qté', x: 300, l: 45, align: 'right' as const },
      { titre: 'Prix unitaire', x: 350, l: 95, align: 'right' as const },
      { titre: 'Montant', x: 450, l: 95, align: 'right' as const },
    ];
    doc.rect(45, doc.y, largeur, 20).fill(VERT);
    const yEntete = doc.y + 6;
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(9);
    colonnes.forEach((c) => doc.text(c.titre, c.x + 4, yEntete, { width: c.l - 8, align: c.align }));
    doc.y = yEntete + 20;
    doc.font('Helvetica').fillColor('#1A2421');
    for (const l of r.lignes) {
      const y = doc.y;
      doc.text(l.libelle, colonnes[0].x + 4, y, { width: colonnes[0].l - 8 });
      const yApres = doc.y;
      doc.text(String(l.quantite), colonnes[1].x + 4, y, { width: colonnes[1].l - 8, align: 'right' });
      doc.text(fcfa(l.prixUnitaire), colonnes[2].x + 4, y, { width: colonnes[2].l - 8, align: 'right' });
      doc.text(fcfa(l.montant), colonnes[3].x + 4, y, { width: colonnes[3].l - 8, align: 'right' });
      doc.y = yApres + 5;
      doc.moveTo(45, doc.y - 2).lineTo(45 + largeur, doc.y - 2).strokeColor('#DDE3E0').lineWidth(0.5).stroke();
    }
    const ligneTotal = (lib: string, val: string, gras = false) => {
      const y = doc.y;
      doc.font(gras ? 'Helvetica-Bold' : 'Helvetica').fontSize(gras ? 11 : 9.5).fillColor(gras ? VERT : '#1A2421');
      doc.text(lib, 300, y, { width: 145, align: 'right' });
      doc.text(val, 450, y, { width: 91, align: 'right' });
      doc.moveDown(0.3);
    };
    doc.moveDown(0.5);
    ligneTotal('Total', fcfa(r.totalFige), true);
    ligneTotal('Déjà payé', fcfa(etat.montantPaye));
    ligneTotal('Reste à payer', fcfa(etat.soldeRestant), true);
    if (etat.soldeRestant > 0 && r.statut !== 'ANNULEE') {
      doc.font('Helvetica').fontSize(8.5).fillColor(OR).text(`À régler au plus tard le ${formatDateHeure(r.dateLimiteSolde)}`, 300, doc.y, { width: 245, align: 'right' });
    }
    if (f.avoirs.length) {
      doc.moveDown(0.5);
      for (const a of f.avoirs) ligneTotal(`Avoir ${a.numero}`, fcfa(-a.montant));
    }

    // Paiements
    doc.moveDown(1);
    doc.font('Helvetica-Bold').fontSize(10).fillColor(VERT).text('Paiements', 45);
    doc.font('Helvetica').fontSize(9).fillColor('#1A2421');
    const prestations = r.encaissements.filter((e) => e.nature !== 'CAUTION' && e.nature !== 'RESTITUTION_CAUTION');
    if (!prestations.length) doc.text('Aucun paiement enregistré.');
    for (const e of prestations) {
      doc.text(`${formatDate(e.encaisseLe)} — ${LIBELLE_NATURE[e.nature]} — ${LIBELLE_MOYEN[e.moyen]} — ${fcfa(e.montant)}${e.recu ? ` (reçu ${e.recu.numero})` : ''}`);
    }

    // Caution & prestataires
    if (r.caution) {
      doc.moveDown(0.6);
      doc.font('Helvetica-Bold').fontSize(10).fillColor(VERT).text('Caution prestataires externes');
      const statut = { DUE: 'à verser', ENCAISSEE: 'encaissée', RESTITUEE: 'restituée', RETENUE_PARTIELLE: 'restituée en partie', RETENUE_TOTALE: 'retenue' }[r.caution.statut];
      doc.font('Helvetica').fontSize(9).fillColor('#1A2421').text(
        `${fcfa(r.caution.montant)} — ${statut}${r.caution.montantRetenu ? `, retenue ${fcfa(r.caution.montantRetenu)} (${r.caution.motifRetenue})` : ''}. Non incluse dans le total.`,
      );
      for (const x of r.prestataires) {
        doc.text(`${x.type === 'TRAITEUR' ? 'Traiteur' : 'Décorateur'} externe : ${x.nom} (${x.telephone}) — engagement tenue HAWA DJEMAN et aucune publicité : accepté`);
      }
    }

    doc.moveDown(0.6);
    doc.font('Helvetica-Bold').fontSize(10).fillColor(VERT).text("Droit à l'image");
    doc.font('Helvetica').fontSize(9).fillColor('#1A2421').text(
      r.droitImage ? "Le client autorise HAWA DJEMAN à filmer et photographier l'événement pour sa communication." : "Le client n'autorise pas l'utilisation d'images de son événement.",
    );

    // Signature
    doc.moveDown(1.2);
    const ySig = doc.y;
    doc.fontSize(9).fillColor(GRIS).text('Signature du client', 45, ySig).text("Cachet de l'établissement", 350, ySig);
    doc.moveDown(3);

    // CGU
    doc.addPage();
    doc.font('Helvetica-Bold').fontSize(12).fillColor(VERT).text(`Conditions générales d'utilisation (version ${r.cgu.version})`);
    doc.moveDown(0.5);
    doc.font('Helvetica').fontSize(8.5).fillColor('#1A2421').text(r.cgu.texte, { align: 'justify', lineGap: 2 });

    return enBuffer(doc);
  }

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
    const doc = new PDFDocument({ size: [226, 440], margins: { top: 14, bottom: 14, left: 12, right: 12 }, info: { Title: `Reçu ${recu.numero}` } });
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
    centre(p.nomEtablissement, 11, true);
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
    if (e.referenceExterne) ligne('Référence', e.referenceExterne);
    if (e.commentaire) ligne('Note', e.commentaire);
    tirets();
    ligne('Total réservation', fcfa(r.totalFige));
    ligne('Total payé', fcfa(etat.montantPaye));
    ligne('Reste à payer', fcfa(etat.soldeRestant), true);
    tirets();
    if (e.encaissePar) centre(`Encaissé par ${e.encaissePar.nom}`, 7.5);
    centre('Merci de votre confiance', 8, true);
    return enBuffer(doc);
  }
}
