/**
 * Export de la liste des réservations (avec les filtres de l'écran) en PDF et en Excel.
 * Fonctions pures : elles reçoivent les lignes déjà chargées et renvoient le fichier en mémoire.
 */
import { Workbook } from 'exceljs';
import PDFDocument from 'pdfkit';
import { dateLocale, fcfa, formatDate, heureLocale } from '../../common/temps';
import { logo } from '../../common/logo';
import { CREME, MiseEnPage } from '../facturation/mise-en-page';

export const LIBELLE_STATUT: Record<string, string> = {
  EN_COURS_PAIEMENT: 'Paiement en cours',
  ATTENTE_VIREMENT: 'Attente virement',
  ACOMPTE_VERSE: 'Acompte versé',
  CONFIRMEE: 'Confirmée',
  TERMINEE: 'Terminée',
  ANNULEE: 'Annulée',
};

const LIBELLE_CAUTION: Record<string, string> = {
  DUE: 'Due',
  ENCAISSEE: 'Encaissée',
  RESTITUEE: 'Restituée',
  RETENUE_PARTIELLE: 'Retenue partielle',
  RETENUE_TOTALE: 'Retenue totale',
};

/** Ce dont l'export a besoin pour chaque réservation (sous-ensemble de ReservationsService.liste). */
export interface LigneExport {
  reference: string;
  debut: Date;
  finPrevue: Date;
  statut: string;
  canal: string;
  nbPersonnes: number;
  totalFige: number;
  montantPaye: number;
  soldeRestant: number;
  client: { nom: string; prenom: string; telephone: string };
  typeEvenement: { nom: string };
  creneau: { libelle: string } | null;
  zone: { nom: string } | null;
  facture: { numero: string } | null;
  caution: { statut: string; montant: number } | null;
}

export interface FiltresExport {
  q?: string;
  du?: string;
  au?: string;
  statut?: string;
}

/** « Du 01/01/2027 au 31/01/2027 · Confirmée · « Traoré » », ou « Toutes les réservations ». */
export function resumeFiltres(f: FiltresExport): string {
  const jj = (d: string) => d.split('-').reverse().join('/');
  const morceaux = [
    f.du && f.au ? `Du ${jj(f.du)} au ${jj(f.au)}` : f.du ? `À partir du ${jj(f.du)}` : f.au ? `Jusqu'au ${jj(f.au)}` : '',
    f.statut ? LIBELLE_STATUT[f.statut] ?? f.statut : '',
    f.q?.trim() ? `Recherche « ${f.q.trim()} »` : '',
  ].filter(Boolean);
  return morceaux.length ? morceaux.join('  ·  ') : 'Toutes les réservations';
}

const espace = (r: LigneExport) => [r.zone?.nom ?? 'Sans espace', r.creneau?.libelle].filter(Boolean).join(' · ');
/** 1500000 → "1 500 000" : l'unité est dans l'en-tête de colonne. */
const montant = (n: number) => fcfa(n).replace(' FCFA', '');
const reste = (r: LigneExport) => (r.statut === 'ANNULEE' ? 0 : r.soldeRestant);

/** Totaux des réservations non annulées. */
function totaux(lignes: LigneExport[]) {
  const actives = lignes.filter((r) => r.statut !== 'ANNULEE');
  return {
    nombre: lignes.length,
    total: actives.reduce((s, r) => s + r.totalFige, 0),
    paye: actives.reduce((s, r) => s + r.montantPaye, 0),
    reste: actives.reduce((s, r) => s + reste(r), 0),
  };
}

/** Liste A4 paysage aux couleurs de la facture. */
export function listePdf(lignes: LigneExport[], filtres: FiltresExport, etablissement: string): Promise<Buffer> {
  const doc = new PDFDocument({
    size: 'A4',
    layout: 'landscape',
    margins: { top: 50, bottom: 50, left: 50, right: 50 },
    bufferPages: true,
    info: { Title: 'Liste des réservations' },
  });
  const m = new MiseEnPage(doc);
  m.entete(etablissement, `${resumeFiltres(filtres)}  ·  Montants en FCFA`, 'LISTE DES RÉSERVATIONS', logo('clair'), 62);
  m.espace(14);

  const t = totaux(lignes);
  m.tableau(
    ['Date', 'Référence', 'Client', 'Événement', 'Espace', 'Pers.', 'Statut', 'Total', 'Payé', 'Reste'],
    [0.1, 0.125, 0.16, 0.1, 0.11, 0.05, 0.1, 0.085, 0.085, 0.085],
    [
      ...lignes.map((r, i) => ({
        cellules: [
          `${formatDate(r.debut)}\n${heureLocale(r.debut)} – ${heureLocale(r.finPrevue)}`,
          r.reference,
          `${r.client.prenom} ${r.client.nom}\n${r.client.telephone}`,
          r.typeEvenement.nom,
          espace(r),
          String(r.nbPersonnes),
          `${LIBELLE_STATUT[r.statut] ?? r.statut}\n${r.canal === 'EN_LIGNE' ? 'En ligne' : 'Guichet'}`,
          montant(r.totalFige),
          montant(r.montantPaye),
          r.statut === 'ANNULEE' ? '—' : montant(r.soldeRestant),
        ],
        fond: i % 2 ? '#FBF8F2' : undefined,
      })),
      {
        cellules: [`${t.nombre} réservation(s)`, '', '', '', '', '', 'Hors annulées', montant(t.total), montant(t.paye), montant(t.reste)],
        gras: true,
        fond: CREME,
      },
    ],
    ['left', 'left', 'left', 'left', 'left', 'right', 'left', 'right', 'right', 'right'],
  );
  m.piedsDePage(`${etablissement}  •  Liste des réservations  •  Éditée le ${formatDate(new Date())} à ${heureLocale(new Date())}`);

  return new Promise((resolve, reject) => {
    const morceaux: Buffer[] = [];
    doc.on('data', (b) => morceaux.push(b));
    doc.on('end', () => resolve(Buffer.concat(morceaux)));
    doc.on('error', reject);
    doc.end();
  });
}

/** Classeur Excel : une ligne par réservation, montants en nombres (additionnables), filtres et volets figés. */
export async function listeXlsx(lignes: LigneExport[], filtres: FiltresExport, etablissement: string): Promise<Buffer> {
  const wb = new Workbook();
  wb.creator = etablissement;
  wb.created = new Date();
  const ws = wb.addWorksheet('Réservations', { views: [{ state: 'frozen', ySplit: 4 }] });

  const colonnes: { titre: string; largeur: number; montant?: boolean }[] = [
    { titre: 'Date', largeur: 12 },
    { titre: 'Début', largeur: 8 },
    { titre: 'Fin', largeur: 8 },
    { titre: 'Référence', largeur: 16 },
    { titre: 'Client', largeur: 24 },
    { titre: 'Téléphone', largeur: 14 },
    { titre: 'Événement', largeur: 16 },
    { titre: 'Espace', largeur: 20 },
    { titre: 'Personnes', largeur: 10 },
    { titre: 'Statut', largeur: 17 },
    { titre: 'Canal', largeur: 10 },
    { titre: 'Total (FCFA)', largeur: 14, montant: true },
    { titre: 'Payé (FCFA)', largeur: 14, montant: true },
    { titre: 'Reste (FCFA)', largeur: 14, montant: true },
    { titre: 'Caution', largeur: 16 },
    { titre: 'Facture', largeur: 16 },
  ];
  colonnes.forEach((c, i) => (ws.getColumn(i + 1).width = c.largeur));

  const derniere = String.fromCharCode(64 + colonnes.length);
  // Logo en haut à gauche (colonnes A-B, lignes 1 à 3), titre à sa droite.
  const image = logo('clair');
  const debutTitre = image ? 'C' : 'A';
  if (image) {
    const id = wb.addImage({ buffer: image as any, extension: 'png' });
    ws.addImage(id, { tl: { col: 0.15, row: 0.1 }, ext: { width: 86, height: 94 } });
    ws.getRow(1).height = 34;
    ws.getRow(2).height = 22;
    ws.getRow(3).height = 22;
  }
  ws.mergeCells(`${debutTitre}1:${derniere}1`);
  ws.getCell(`${debutTitre}1`).value = `${etablissement} — Liste des réservations`;
  ws.getCell(`${debutTitre}1`).font = { bold: true, size: 14, color: { argb: 'FF641D2F' } };
  ws.getCell(`${debutTitre}1`).alignment = { vertical: 'bottom' };
  ws.mergeCells(`${debutTitre}2:${derniere}2`);
  ws.getCell(`${debutTitre}2`).value = `${resumeFiltres(filtres)} — éditée le ${formatDate(new Date())} à ${heureLocale(new Date())}`;
  ws.getCell(`${debutTitre}2`).font = { italic: true, color: { argb: 'FF7A7074' } };

  const entete = ws.getRow(4);
  colonnes.forEach((c, i) => (entete.getCell(i + 1).value = c.titre));
  for (let i = 1; i <= colonnes.length; i++) {
    entete.getCell(i).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    entete.getCell(i).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF641D2F' } };
  }
  entete.alignment = { vertical: 'middle' };
  entete.height = 20;

  for (const r of lignes) {
    const ligne = ws.addRow([
      dateLocale(r.debut).split('-').reverse().join('/'),
      heureLocale(r.debut),
      heureLocale(r.finPrevue),
      r.reference,
      `${r.client.prenom} ${r.client.nom}`,
      r.client.telephone,
      r.typeEvenement.nom,
      espace(r),
      r.nbPersonnes,
      LIBELLE_STATUT[r.statut] ?? r.statut,
      r.canal === 'EN_LIGNE' ? 'En ligne' : 'Guichet',
      r.totalFige,
      r.montantPaye,
      reste(r),
      r.caution ? `${LIBELLE_CAUTION[r.caution.statut] ?? r.caution.statut} (${r.caution.montant})` : '',
      r.facture?.numero ?? '',
    ]);
    if (r.statut === 'ANNULEE') ligne.font = { color: { argb: 'FF9A9094' }, strike: true };
  }

  const premiere = 5;
  const fin = 4 + lignes.length;
  const t = ws.addRow([]);
  t.getCell(1).value = `${lignes.length} réservation(s) — totaux hors annulées`;
  colonnes.forEach((c, i) => {
    if (!c.montant || !lignes.length) return;
    const col = String.fromCharCode(65 + i);
    // SUMIF : les annulées ne comptent pas, comme à l'écran.
    const somme = lignes.filter((r) => r.statut !== 'ANNULEE').reduce((s, r) => s + [r.totalFige, r.montantPaye, reste(r)][colonnes.filter((x) => x.montant).indexOf(c)], 0);
    t.getCell(i + 1).value = { formula: `SUMIF(J${premiere}:J${fin},"<>Annulée",${col}${premiere}:${col}${fin})`, result: somme };
  });
  for (let i = 1; i <= colonnes.length; i++) {
    t.getCell(i).font = { bold: true };
    t.getCell(i).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF4ECD8' } };
  }

  colonnes.forEach((c, i) => {
    if (c.montant) ws.getColumn(i + 1).numFmt = '#,##0';
  });
  if (lignes.length) ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: fin, column: colonnes.length } };

  return Buffer.from(await wb.xlsx.writeBuffer());
}
