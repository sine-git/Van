/**
 * Export de la liste des réservations (filtres de l'écran) en « fiche de suivi des événements »,
 * sur le modèle papier de l'établissement : semaine, responsable du suivi, décoration / nourriture /
 * service traiteur en Oui / Non, montant et avance, état à cocher, points à vérifier et consigne.
 * Fonctions pures : elles reçoivent les lignes déjà chargées et renvoient le fichier en mémoire.
 */
import { Workbook } from 'exceljs';
import PDFDocument from 'pdfkit';
import { logo } from '../../common/logo';
import { dateLocale, decalageMinutes, fcfa, formatDate, heureLocale } from '../../common/temps';
import { BORDEAUX } from '../facturation/mise-en-page';

export const LIBELLE_STATUT: Record<string, string> = {
  EN_COURS_PAIEMENT: 'Paiement en cours',
  ATTENTE_VIREMENT: 'Attente virement',
  ACOMPTE_VERSE: 'Acompte versé',
  CONFIRMEE: 'Confirmée',
  TERMINEE: 'Terminée',
  ANNULEE: 'Annulée',
};

/** Ce dont l'export a besoin pour chaque réservation (ReservationsService.pourExport). */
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
  notes?: string;
  formuleDeco?: { nom: string } | null;
  prestations?: { type: string; libelle: string; quantite: number; code: string | null }[];
  prestataires?: { type: string; nom: string; telephone: string }[];
}

export interface FiltresExport {
  q?: string;
  du?: string;
  au?: string;
  statut?: string;
}

/** Une prestation de la fiche : prise en charge par l'établissement (Oui) ou non, et le détail. */
interface Prestation {
  oui: boolean;
  details: string;
}

export type Etat = 'Confirmée' | 'En attente' | 'Annulée';
export const ETATS: Etat[] = ['Confirmée', 'En attente', 'Annulée'];

export const POINTS_A_VERIFIER = ['Décoration confirmée', 'Menu validé', "Nombre d'invités confirmé", 'Équipe traiteur prévue', 'Paiement vérifié'];
export const CONSIGNE =
  "Inscrire toutes les réservations de la semaine, même si certaines prestations (décoration, nourriture ou traiteur) ne sont pas prises en charge par l'établissement. Indiquer « Non » ou « Client s'en charge » pour éviter toute confusion.";

const REPAS = ['PETIT_DEJEUNER', 'PAUSE_DEJEUNER'];
export const montant = (n: number) => fcfa(n).replace(' FCFA', '');
export const jj = (d: string) => d.split('-').reverse().join('/');

/** « samedi » pour une date, à l'heure locale de l'établissement. */
export function jourSemaine(d: Date): string {
  return new Date(d.getTime() + decalageMinutes() * 60_000).toLocaleDateString('fr-FR', { weekday: 'long', timeZone: 'UTC' });
}

/** Les colonnes de la fiche, déduites de la réservation. */
export function fiche(r: LigneExport) {
  const prestations = r.prestations ?? [];
  const externe = (type: string) => (r.prestataires ?? []).find((p) => p.type === type);
  const chargeClient = (type: string) => {
    const p = externe(type);
    return p ? `Client s'en charge : ${p.nom}${p.telephone ? ` (${p.telephone})` : ''}` : '';
  };

  const decoLigne = prestations.find((p) => p.type === 'DECORATION');
  const decoration: Prestation = r.formuleDeco
    ? { oui: true, details: `${r.formuleDeco.nom}${decoLigne ? ` — ${decoLigne.quantite} pers.` : ''}` }
    : { oui: false, details: chargeClient('DECORATEUR') };

  const options = prestations.filter((p) => p.type === 'OPTION');
  const estRepas = (p: (typeof options)[number]) => (p.code ? REPAS.includes(p.code) : /d[ée]jeuner|d[îi]ner|repas|menu/i.test(p.libelle));
  const estTraiteur = (p: (typeof options)[number]) => (p.code ? p.code === 'TRAITEUR' : /traiteur/i.test(p.libelle));
  const repas = options.filter(estRepas);
  const traiteurs = options.filter(estTraiteur);
  const autres = options.filter((p) => !estRepas(p) && !estTraiteur(p));

  const nourriture: Prestation = repas.length
    ? { oui: true, details: repas.map((p) => `${p.libelle} × ${p.quantite}`).join(', ') }
    : { oui: false, details: chargeClient('TRAITEUR') };
  const traiteur: Prestation = traiteurs.length
    ? { oui: true, details: traiteurs.map((p) => p.libelle).join(', ') }
    : { oui: false, details: chargeClient('TRAITEUR') };

  const etat: Etat = r.statut === 'ANNULEE' ? 'Annulée' : r.statut === 'EN_COURS_PAIEMENT' || r.statut === 'ATTENTE_VIREMENT' ? 'En attente' : 'Confirmée';
  const observations = [
    r.statut === 'TERMINEE' ? 'Terminée' : '',
    r.statut === 'ACOMPTE_VERSE' ? `Solde dû : ${montant(r.soldeRestant)}` : '',
    r.statut === 'ATTENTE_VIREMENT' ? 'Virement attendu' : '',
    r.statut === 'EN_COURS_PAIEMENT' ? 'Paiement en ligne en cours' : '',
    autres.length ? autres.map((p) => p.libelle).join(', ') : '',
    r.notes?.trim() ? r.notes.trim().slice(0, 120) : '',
  ].filter(Boolean);

  return { decoration, nourriture, traiteur, etat, observations };
}

/** Période de la fiche : celle des filtres, sinon de la première à la dernière réservation. */
export function semaine(lignes: LigneExport[], f: FiltresExport): { du: string; au: string } {
  const dates = lignes.map((r) => dateLocale(r.debut)).sort();
  return { du: f.du ? jj(f.du) : dates.length ? jj(dates[0]) : '', au: f.au ? jj(f.au) : dates.length ? jj(dates[dates.length - 1]) : '' };
}

/** Résumé des filtres, pour le journal. */
export function resumeFiltres(f: FiltresExport): string {
  const morceaux = [
    f.du && f.au ? `Du ${jj(f.du)} au ${jj(f.au)}` : f.du ? `À partir du ${jj(f.du)}` : f.au ? `Jusqu'au ${jj(f.au)}` : '',
    f.statut ? LIBELLE_STATUT[f.statut] ?? f.statut : '',
    f.q?.trim() ? `Recherche « ${f.q.trim()} »` : '',
  ].filter(Boolean);
  return morceaux.length ? morceaux.join('  ·  ') : 'Toutes les réservations';
}

/** Statut et recherche (les dates sont déjà dans « Semaine du … au … »). */
export function autresFiltres(f: FiltresExport): string {
  return [f.statut ? LIBELLE_STATUT[f.statut] ?? f.statut : '', f.q?.trim() ? `Recherche « ${f.q.trim()} »` : ''].filter(Boolean).join('  ·  ');
}

// ─────────────────────────────── PDF ───────────────────────────────

const OR = '#C5A75F';
const TEXTE = '#2B2226';
const GRIS = '#7A7074';
const FILET = '#DDD5D3';
const MARGE = 28;
const BAS = 44;

/** Colonnes de la fiche papier, largeurs en points (A4 paysage, 786 pt utiles). */
const COLONNES: { titre: string; largeur: number }[] = [
  { titre: 'N°', largeur: 22 },
  { titre: 'Jour / Date', largeur: 58 },
  { titre: 'Client / Téléphone', largeur: 86 },
  { titre: 'Événement', largeur: 84 },
  { titre: 'Espace / Heure', largeur: 72 },
  { titre: 'Nb invités', largeur: 36 },
  { titre: 'DÉCORATION\nOui / Non · Détails', largeur: 92 },
  { titre: 'NOURRITURE\nOui / Non · Menu / Quantité', largeur: 92 },
  { titre: 'SERVICE TRAITEUR\nOui / Non · Personnel / Détails', largeur: 92 },
  { titre: 'Montant / Avance', largeur: 72 },
  { titre: 'État / Observations', largeur: 80 },
];

/** Fiche de suivi des événements, A4 paysage, prête à imprimer et à cocher. */
export function listePdf(lignes: LigneExport[], filtres: FiltresExport, etablissement: string): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 0, bufferPages: true, info: { Title: 'Fiche de suivi des événements' } });
  const largeur = doc.page.width - 2 * MARGE;
  const hauteurPage = doc.page.height;
  const xs = COLONNES.map((_, i) => MARGE + COLONNES.slice(0, i).reduce((s, c) => s + c.largeur, 0));
  const PAD = 4;

  type Style = { taille?: number; gras?: boolean; couleur?: string; align?: 'left' | 'center' | 'right'; italique?: boolean };
  const texte = (t: string, x: number, y: number, w: number, o: Style = {}) => {
    doc
      .font(o.gras ? 'Helvetica-Bold' : o.italique ? 'Helvetica-Oblique' : 'Helvetica')
      .fontSize(o.taille ?? 7.5)
      .fillColor(o.couleur ?? TEXTE)
      .text(t, x, y, { width: w, align: o.align ?? 'left', lineGap: 0.5 });
  };
  const hauteurTexte = (t: string, w: number, taille = 7.5, gras = false) =>
    t ? doc.font(gras ? 'Helvetica-Bold' : 'Helvetica').fontSize(taille).heightOfString(t, { width: w, lineGap: 0.5 }) : 0;
  const rond = (x: number, y: number, plein: boolean) => {
    doc.circle(x, y, 2.6).lineWidth(0.7);
    if (plein) doc.fillAndStroke(BORDEAUX, BORDEAUX);
    else doc.strokeColor(GRIS).stroke();
  };
  const carre = (x: number, y: number, plein: boolean) => {
    doc.rect(x, y, 5.6, 5.6).lineWidth(0.7);
    if (plein) doc.fillAndStroke(BORDEAUX, BORDEAUX);
    else doc.strokeColor(GRIS).stroke();
  };

  // ── En-tête de la première page : logo, titre, semaine, responsable du suivi.
  const image = logo('clair');
  let y = 22;
  if (image) doc.image(image, MARGE, y, { height: 54 });
  texte('FICHE DE SUIVI DES ÉVÉNEMENTS', MARGE, y + 6, largeur, { taille: 15, gras: true, couleur: BORDEAUX, align: 'center' });
  const s = semaine(lignes, filtres);
  const vide = '...... / ...... / ............';
  texte(`Semaine du : ${s.du || vide}   au : ${s.au || vide}`, MARGE, y + 28, largeur, { taille: 9.5, align: 'center' });
  const autres = autresFiltres(filtres);
  if (autres) texte(autres, MARGE, y + 42, largeur, { taille: 8, italique: true, couleur: OR, align: 'center' });
  texte('Responsable du suivi :', MARGE + largeur - 210, y + 28, 100, { taille: 9.5 });
  doc.moveTo(MARGE + largeur - 112, y + 38).lineTo(MARGE + largeur, y + 38).lineWidth(0.6).dash(1.5, { space: 1.5 }).strokeColor(GRIS).stroke().undash();
  y = 86;

  const enteteTableau = () => {
    const h = 34;
    doc.rect(MARGE, y, largeur, h).fillAndStroke(BORDEAUX, OR);
    COLONNES.forEach((c, i) => {
      const ht = hauteurTexte(c.titre, c.largeur - 2 * PAD, 6.8, true);
      texte(c.titre, xs[i] + PAD, y + (h - ht) / 2, c.largeur - 2 * PAD, { taille: 6.8, gras: true, couleur: '#FFFFFF', align: 'center' });
    });
    xs.slice(1).forEach((x) => doc.moveTo(x, y).lineTo(x, y + h).lineWidth(0.5).strokeColor('#8E4A5C').stroke());
    y += h;
  };
  enteteTableau();

  // ── Une ligne par événement.
  lignes.forEach((r, n) => {
    const f = fiche(r);
    const w = (i: number) => COLONNES[i].largeur - 2 * PAD;
    const cellules: string[] = [
      String(n + 1),
      `${jourSemaine(r.debut)}\n${formatDate(r.debut)}`,
      `${r.client.prenom} ${r.client.nom}\n${r.client.telephone}`,
      `${r.typeEvenement.nom}\n${r.reference}`,
      `${r.zone?.nom ?? 'Sans espace'}${r.creneau ? ` · ${r.creneau.libelle}` : ''}\n${heureLocale(r.debut)} – ${heureLocale(r.finPrevue)}`,
      String(r.nbPersonnes),
    ];
    const prestations = [f.decoration, f.nourriture, f.traiteur];
    const detailMontant = [`Avance : ${montant(r.montantPaye)}`, r.statut !== 'ANNULEE' && r.soldeRestant > 0 ? `Reste : ${montant(r.soldeRestant)}` : ''].filter(Boolean).join('\n');
    const obs = f.observations.join('\n');

    const h = Math.max(
      46,
      ...cellules.map((t, i) => hauteurTexte(t, w(i)) + 2 * PAD + 2),
      ...prestations.map((p, k) => 14 + hauteurTexte(p.details, w(6 + k), 6.8) + 2 * PAD),
      12 + hauteurTexte(detailMontant, w(9), 7) + 2 * PAD,
      31 + hauteurTexte(obs, w(10), 6.8) + 2 * PAD,
    );
    if (y + h > hauteurPage - BAS - 6) {
      doc.addPage();
      y = MARGE;
      enteteTableau();
    }
    if (n % 2) doc.rect(MARGE, y, largeur, h).fill('#FBF8F2');

    cellules.forEach((t, i) => texte(t, xs[i] + PAD, y + PAD + 1, w(i), { gras: i === 0, align: i === 0 || i === 5 ? 'center' : 'left' }));

    prestations.forEach((p, k) => {
      const x = xs[6 + k] + PAD;
      rond(x + 3, y + PAD + 5, p.oui);
      texte('Oui', x + 8, y + PAD + 1.5, 20, { gras: p.oui });
      rond(x + 34, y + PAD + 5, !p.oui);
      texte('Non', x + 39, y + PAD + 1.5, 24, { gras: !p.oui });
      if (p.details) texte(p.details, x, y + PAD + 13, w(6 + k), { taille: 6.8, couleur: p.oui ? TEXTE : GRIS });
    });

    const xm = xs[9] + PAD;
    texte(montant(r.totalFige), xm, y + PAD + 1, w(9), { gras: true, align: 'right' });
    texte(detailMontant, xm, y + PAD + 11, w(9), { taille: 7, couleur: GRIS, align: 'right' });

    const xe = xs[10] + PAD;
    ETATS.forEach((e, k) => {
      carre(xe, y + PAD + 1.5 + k * 9.5, e === f.etat);
      texte(e, xe + 9, y + PAD + 1 + k * 9.5, w(10) - 9, { taille: 7.2, gras: e === f.etat, couleur: e === f.etat ? TEXTE : GRIS });
    });
    if (obs) texte(obs, xe, y + PAD + 31, w(10), { taille: 6.8, italique: true });

    // Grille.
    xs.slice(1).forEach((x) => doc.moveTo(x, y).lineTo(x, y + h).lineWidth(0.5).strokeColor(FILET).stroke());
    doc.moveTo(MARGE, y + h).lineTo(MARGE + largeur, y + h).lineWidth(0.5).strokeColor(FILET).stroke();
    doc.moveTo(MARGE, y).lineTo(MARGE, y + h).moveTo(MARGE + largeur, y).lineTo(MARGE + largeur, y + h).lineWidth(0.8).strokeColor(OR).stroke();
    y += h;
  });
  doc.moveTo(MARGE, y).lineTo(MARGE + largeur, y).lineWidth(0.8).strokeColor(OR).stroke();

  // ── Totaux, points à vérifier et consigne.
  const actives = lignes.filter((r) => r.statut !== 'ANNULEE');
  if (y + 62 > hauteurPage - BAS) {
    doc.addPage();
    y = MARGE;
  }
  y += 8;
  const somme = (cle: (r: LigneExport) => number) => fcfa(actives.reduce((a, r) => a + cle(r), 0));
  texte(
    `${lignes.length} événement(s)  ·  Montant total (hors annulés) : ${somme((r) => r.totalFige)}  ·  Avances : ${somme((r) => r.montantPaye)}  ·  Reste : ${somme((r) => r.soldeRestant)}`,
    MARGE, y, largeur, { taille: 8, gras: true, couleur: BORDEAUX },
  );
  y += 15;
  texte('POINT À VÉRIFIER AVANT CHAQUE ÉVÉNEMENT :', MARGE, y, 200, { taille: 7.8, gras: true });
  let x = MARGE + 196;
  for (const point of POINTS_A_VERIFIER) {
    carre(x, y + 0.6, false);
    texte(point, x + 9, y, 140, { taille: 7.8 });
    x += 9 + doc.font('Helvetica').fontSize(7.8).widthOfString(point) + 16;
  }
  y += 14;
  doc.font('Helvetica-Bold').fontSize(7.5).fillColor(TEXTE).text('Consigne : ', MARGE, y, { width: largeur, continued: true });
  doc.font('Helvetica').text(CONSIGNE);

  // ── Pied de page numéroté.
  const { start, count } = doc.bufferedPageRange();
  const edition = `Éditée le ${formatDate(new Date())} à ${heureLocale(new Date())}`;
  for (let i = start; i < start + count; i++) {
    doc.switchToPage(i);
    const yp = hauteurPage - 26;
    doc.font('Helvetica').fontSize(7).fillColor(GRIS);
    doc.text(`${etablissement}  •  Fiche de suivi des événements  •  ${edition}`, MARGE, yp, { width: largeur * 0.8, lineBreak: false });
    doc.text(`Page ${i + 1} / ${count}`, MARGE, yp, { width: largeur, align: 'right', lineBreak: false });
  }

  return new Promise((resolve, reject) => {
    const morceaux: Buffer[] = [];
    doc.on('data', (b) => morceaux.push(b));
    doc.on('end', () => resolve(Buffer.concat(morceaux)));
    doc.on('error', reject);
    doc.end();
  });
}

// ─────────────────────────────── Excel ───────────────────────────────

/** Même fiche en classeur : une ligne par événement, listes déroulantes Oui / Non et État. */
export async function listeXlsx(lignes: LigneExport[], filtres: FiltresExport, etablissement: string): Promise<Buffer> {
  const wb = new Workbook();
  wb.creator = etablissement;
  wb.created = new Date();
  const ws = wb.addWorksheet('Suivi des événements', {
    views: [{ state: 'frozen', ySplit: 5 }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 },
  });

  type Col = { titre: string; largeur: number; montant?: boolean; choix?: string[] };
  const OUI_NON = ['Oui', 'Non', "Client s'en charge"];
  const colonnes: Col[] = [
    { titre: 'N°', largeur: 5 },
    { titre: 'Jour', largeur: 10 },
    { titre: 'Date', largeur: 11 },
    { titre: 'Heure', largeur: 12 },
    { titre: 'Client', largeur: 22 },
    { titre: 'Téléphone', largeur: 14 },
    { titre: 'Événement', largeur: 22 },
    { titre: 'Espace', largeur: 16 },
    { titre: 'Nb invités', largeur: 9 },
    { titre: 'Décoration', largeur: 12, choix: OUI_NON },
    { titre: 'Décoration — détails', largeur: 24 },
    { titre: 'Nourriture', largeur: 12, choix: OUI_NON },
    { titre: 'Menu / quantité', largeur: 26 },
    { titre: 'Service traiteur', largeur: 13, choix: OUI_NON },
    { titre: 'Personnel / détails', largeur: 26 },
    { titre: 'Montant (FCFA)', largeur: 13, montant: true },
    { titre: 'Avance (FCFA)', largeur: 13, montant: true },
    { titre: 'Reste (FCFA)', largeur: 13, montant: true },
    { titre: 'État', largeur: 12, choix: ETATS },
    { titre: 'Observations', largeur: 30 },
  ];
  const lettre = (i: number) => String.fromCharCode(65 + i);
  const derniere = lettre(colonnes.length - 1);
  const colEtat = lettre(colonnes.findIndex((c) => c.titre === 'État'));
  colonnes.forEach((c, i) => (ws.getColumn(i + 1).width = c.largeur));

  // En-tête : logo (A1:B4), titre, semaine, responsable du suivi.
  const image = logo('clair');
  const t0 = image ? 'C' : 'A';
  if (image) {
    const id = wb.addImage({ buffer: image as any, extension: 'png' });
    ws.addImage(id, { tl: { col: 0.2, row: 0.15 }, ext: { width: 80, height: 88 } });
  }
  [30, 20, 20, 12].forEach((h, i) => (ws.getRow(i + 1).height = h));
  const s = semaine(lignes, filtres);
  const ligneEntete = (n: number, valeur: string, font: Partial<import('exceljs').Font>) => {
    ws.mergeCells(`${t0}${n}:${derniere}${n}`);
    const c = ws.getCell(`${t0}${n}`);
    c.value = valeur;
    c.font = font;
    c.alignment = { vertical: 'middle' };
  };
  ligneEntete(1, `${etablissement} — Fiche de suivi des événements`, { bold: true, size: 15, color: { argb: 'FF641D2F' } });
  const autres = autresFiltres(filtres);
  ligneEntete(2, `Semaine du ${s.du || '…'} au ${s.au || '…'}${autres ? `  (${autres})` : ''}  —  éditée le ${formatDate(new Date())} à ${heureLocale(new Date())}`, { italic: true, color: { argb: 'FF7A7074' } });
  ligneEntete(3, 'Responsable du suivi : ______________________________', { color: { argb: 'FF2B2226' } });

  const entete = ws.getRow(5);
  colonnes.forEach((c, i) => {
    const cell = entete.getCell(i + 1);
    cell.value = c.titre;
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF641D2F' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  });
  entete.height = 30;

  const premiere = 6;
  lignes.forEach((r, n) => {
    const f = fiche(r);
    const ouiNon = (p: Prestation) => (p.oui ? 'Oui' : p.details.startsWith("Client s'en charge") ? "Client s'en charge" : 'Non');
    const detail = (p: Prestation) => p.details.replace(/^Client s'en charge : /, '');
    const ligne = ws.addRow([
      n + 1,
      jourSemaine(r.debut),
      jj(dateLocale(r.debut)),
      `${heureLocale(r.debut)} – ${heureLocale(r.finPrevue)}`,
      `${r.client.prenom} ${r.client.nom}`,
      r.client.telephone,
      `${r.typeEvenement.nom} (${r.reference})`,
      `${r.zone?.nom ?? 'Sans espace'}${r.creneau ? ` · ${r.creneau.libelle}` : ''}`,
      r.nbPersonnes,
      ouiNon(f.decoration),
      detail(f.decoration),
      ouiNon(f.nourriture),
      detail(f.nourriture),
      ouiNon(f.traiteur),
      detail(f.traiteur),
      r.totalFige,
      r.montantPaye,
      r.statut === 'ANNULEE' ? 0 : r.soldeRestant,
      f.etat,
      f.observations.join(' · '),
    ]);
    ligne.alignment = { vertical: 'top', wrapText: true };
    colonnes.forEach((c, i) => {
      if (c.choix) ligne.getCell(i + 1).dataValidation = { type: 'list', allowBlank: true, formulae: [`"${c.choix.join(',')}"`] };
      if (n % 2) ligne.getCell(i + 1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFBF8F2' } };
    });
    if (f.etat === 'Annulée') ligne.font = { color: { argb: 'FF9A9094' }, strike: true };
  });

  const fin = premiere + lignes.length - 1;
  const t = ws.addRow([]);
  t.getCell(1).value = `${lignes.length} événement(s) — totaux hors annulés`;
  const actives = lignes.filter((r) => r.statut !== 'ANNULEE');
  const sommes = [actives.reduce((a, r) => a + r.totalFige, 0), actives.reduce((a, r) => a + r.montantPaye, 0), actives.reduce((a, r) => a + r.soldeRestant, 0)];
  const montants = colonnes.map((c, i) => ({ c, i })).filter((x) => x.c.montant);
  montants.forEach(({ i }, k) => {
    if (!lignes.length) return;
    const col = lettre(i);
    // SUMIF : les annulés ne comptent pas, comme à l'écran.
    t.getCell(i + 1).value = { formula: `SUMIF(${colEtat}${premiere}:${colEtat}${fin},"<>Annulée",${col}${premiere}:${col}${fin})`, result: sommes[k] };
  });
  for (let i = 1; i <= colonnes.length; i++) {
    t.getCell(i).font = { bold: true };
    t.getCell(i).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF4ECD8' } };
  }
  montants.forEach(({ i }) => (ws.getColumn(i + 1).numFmt = '#,##0'));
  if (lignes.length) ws.autoFilter = { from: { row: 5, column: 1 }, to: { row: fin, column: colonnes.length } };

  // Points à vérifier et consigne, comme sur la fiche papier.
  ws.addRow([]);
  const points = ws.addRow([`POINT À VÉRIFIER AVANT CHAQUE ÉVÉNEMENT :   ${POINTS_A_VERIFIER.map((p) => `☐ ${p}`).join('    ')}`]);
  ws.mergeCells(`A${points.number}:${derniere}${points.number}`);
  points.font = { bold: true };
  const consigne = ws.addRow([`Consigne : ${CONSIGNE}`]);
  ws.mergeCells(`A${consigne.number}:${derniere}${consigne.number}`);
  consigne.alignment = { wrapText: true, vertical: 'top' };
  consigne.height = 30;

  return Buffer.from(await wb.xlsx.writeBuffer());
}
