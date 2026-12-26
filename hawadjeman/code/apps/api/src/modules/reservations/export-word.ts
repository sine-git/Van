/**
 * Fiche de suivi des événements au format Word (.docx), même contenu que le PDF :
 * modifiable à la main (cocher, compléter les détails, signer) avant impression.
 */
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  ImageRun,
  PageNumber,
  PageOrientation,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import { logo } from '../../common/logo';
import { fcfa, formatDate, heureLocale } from '../../common/temps';
import { autresFiltres, CONSIGNE, ETATS, fiche, FiltresExport, jourSemaine, LigneExport, montant, POINTS_A_VERIFIER, semaine } from './export-liste';

const BORDEAUX = '641D2F';
const OR = 'C5A75F';
const TEXTE = '2B2226';
const GRIS = '7A7074';
const FILET = 'DDD5D3';
const POLICE = 'Arial';

/** Largeurs des colonnes en points (comme le PDF), converties en twips (×20). */
const COLONNES: { titre: string[]; largeur: number }[] = [
  { titre: ['N°'], largeur: 22 },
  { titre: ['Jour / Date'], largeur: 58 },
  { titre: ['Client / Téléphone'], largeur: 86 },
  { titre: ['Événement'], largeur: 84 },
  { titre: ['Espace / Heure'], largeur: 72 },
  { titre: ['Nb invités'], largeur: 36 },
  { titre: ['DÉCORATION', 'Oui / Non · Détails'], largeur: 92 },
  { titre: ['NOURRITURE', 'Oui / Non · Menu / Quantité'], largeur: 92 },
  { titre: ['SERVICE TRAITEUR', 'Oui / Non · Personnel / Détails'], largeur: 92 },
  { titre: ['Montant / Avance'], largeur: 72 },
  { titre: ['État / Observations'], largeur: 80 },
];
const tw = (pt: number) => Math.round(pt * 20);

type Style = { gras?: boolean; italique?: boolean; couleur?: string; taille?: number };
const run = (t: string, o: Style = {}) =>
  new TextRun({ text: t, bold: o.gras, italics: o.italique, color: o.couleur ?? TEXTE, size: Math.round((o.taille ?? 7.5) * 2), font: POLICE });
const para = (enfants: TextRun[], align: (typeof AlignmentType)[keyof typeof AlignmentType] = AlignmentType.LEFT, apres = 0) =>
  new Paragraph({ children: enfants, alignment: align, spacing: { before: 0, after: apres, line: 228 } });
const lignes = (textes: string[], o: Style = {}, align?: (typeof AlignmentType)[keyof typeof AlignmentType]) =>
  textes.filter((t) => t !== '').map((t) => para([run(t, o)], align));

const bord = (couleur: string, taille = 4) => ({ style: BorderStyle.SINGLE, size: taille, color: couleur });
const sansBord = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };

function cellule(enfants: Paragraph[], largeur: number, fond?: string, centre = false) {
  return new TableCell({
    children: enfants.length ? enfants : [para([run('')])],
    width: { size: tw(largeur), type: WidthType.DXA },
    shading: fond ? { type: ShadingType.CLEAR, color: 'auto', fill: fond } : undefined,
    verticalAlign: centre ? VerticalAlign.CENTER : VerticalAlign.TOP,
    margins: { top: 60, bottom: 60, left: 70, right: 70 },
    borders: { top: bord(FILET), bottom: bord(FILET), left: bord(FILET), right: bord(FILET) },
  });
}

/** « ● Oui  ○ Non » puis le détail, comme les ronds à cocher de la fiche papier. */
function ouiNon(oui: boolean, details: string): Paragraph[] {
  return [
    para([run(oui ? '● ' : '○ ', { couleur: oui ? BORDEAUX : GRIS }), run('Oui', { gras: oui }), run('     '), run(!oui ? '● ' : '○ ', { couleur: !oui ? BORDEAUX : GRIS }), run('Non', { gras: !oui })], AlignmentType.LEFT, 40),
    ...lignes([details], { taille: 6.8, couleur: oui ? TEXTE : GRIS }),
  ];
}

export async function listeDocx(donnees: LigneExport[], filtres: FiltresExport, etablissement: string): Promise<Buffer> {
  const s = semaine(donnees, filtres);
  const vide = '...... / ...... / ............';
  const autres = autresFiltres(filtres);
  const image = logo('clair');

  // ── En-tête : logo à gauche, titre et semaine au centre, responsable à droite (tableau sans bordures).
  const enteteTitre = new Table({
    layout: TableLayoutType.FIXED,
    width: { size: tw(786), type: WidthType.DXA },
    columnWidths: [tw(90), tw(486), tw(210)],
    borders: { top: sansBord, bottom: sansBord, left: sansBord, right: sansBord, insideHorizontal: sansBord, insideVertical: sansBord },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: tw(90), type: WidthType.DXA },
            borders: { top: sansBord, bottom: sansBord, left: sansBord, right: sansBord },
            children: [image ? new Paragraph({ children: [new ImageRun({ type: 'png', data: image, transformation: { width: 50, height: 55 } })] }) : para([run('')])],
          }),
          new TableCell({
            width: { size: tw(486), type: WidthType.DXA },
            borders: { top: sansBord, bottom: sansBord, left: sansBord, right: sansBord },
            children: [
              para([run('FICHE DE SUIVI DES ÉVÉNEMENTS', { gras: true, taille: 15, couleur: BORDEAUX })], AlignmentType.CENTER, 80),
              para([run(`Semaine du : ${s.du || vide}   au : ${s.au || vide}`, { taille: 9.5 })], AlignmentType.CENTER),
              ...(autres ? [para([run(autres, { taille: 8, italique: true, couleur: OR })], AlignmentType.CENTER)] : []),
            ],
          }),
          new TableCell({
            width: { size: tw(210), type: WidthType.DXA },
            verticalAlign: VerticalAlign.CENTER,
            borders: { top: sansBord, bottom: sansBord, left: sansBord, right: sansBord },
            children: [para([run('Responsable du suivi : ', { taille: 9.5 }), run('..............................', { taille: 9.5, couleur: GRIS })], AlignmentType.RIGHT)],
          }),
        ],
      }),
    ],
  });

  // ── Tableau des événements ; la ligne d'en-tête se répète sur chaque page.
  const ligneTitres = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: COLONNES.map((c) =>
      cellule(
        c.titre.map((t, i) => para([run(t, { gras: true, couleur: 'FFFFFF', taille: i ? 6.2 : 6.8 })], AlignmentType.CENTER)),
        c.largeur,
        BORDEAUX,
        true,
      ),
    ),
  });

  const lignesEvenements = donnees.map((r, n) => {
    const f = fiche(r);
    const fond = n % 2 ? 'FBF8F2' : undefined;
    const contenus: Paragraph[][] = [
      lignes([String(n + 1)], { gras: true }, AlignmentType.CENTER),
      lignes([jourSemaine(r.debut), formatDate(r.debut)]),
      lignes([`${r.client.prenom} ${r.client.nom}`, r.client.telephone]),
      lignes([r.typeEvenement.nom, r.reference]),
      lignes([`${r.zone?.nom ?? 'Sans espace'}${r.creneau ? ` · ${r.creneau.libelle}` : ''}`, `${heureLocale(r.debut)} – ${heureLocale(r.finPrevue)}`]),
      lignes([String(r.nbPersonnes)], {}, AlignmentType.CENTER),
      ouiNon(f.decoration.oui, f.decoration.details),
      ouiNon(f.nourriture.oui, f.nourriture.details),
      ouiNon(f.traiteur.oui, f.traiteur.details),
      [
        ...lignes([montant(r.totalFige)], { gras: true }, AlignmentType.RIGHT),
        ...lignes([`Avance : ${montant(r.montantPaye)}`, r.statut !== 'ANNULEE' && r.soldeRestant > 0 ? `Reste : ${montant(r.soldeRestant)}` : ''], { taille: 7, couleur: GRIS }, AlignmentType.RIGHT),
      ],
      [
        ...ETATS.map((e) => para([run(e === f.etat ? '■ ' : '☐ ', { couleur: e === f.etat ? BORDEAUX : GRIS }), run(e, { gras: e === f.etat, couleur: e === f.etat ? TEXTE : GRIS, taille: 7.2 })])),
        ...lignes(f.observations, { taille: 6.8, italique: true }),
      ],
    ];
    return new TableRow({ cantSplit: true, children: contenus.map((c, i) => cellule(c, COLONNES[i].largeur, fond)) });
  });

  const tableau = new Table({
    layout: TableLayoutType.FIXED,
    width: { size: tw(786), type: WidthType.DXA },
    columnWidths: COLONNES.map((c) => tw(c.largeur)),
    borders: { top: bord(OR, 8), bottom: bord(OR, 8), left: bord(OR, 8), right: bord(OR, 8), insideHorizontal: bord(FILET), insideVertical: bord(FILET) },
    rows: [ligneTitres, ...lignesEvenements],
  });

  // ── Totaux, points à vérifier et consigne.
  const actives = donnees.filter((r) => r.statut !== 'ANNULEE');
  const somme = (cle: (r: LigneExport) => number) => fcfa(actives.reduce((a, r) => a + cle(r), 0));
  const pied: Paragraph[] = [
    new Paragraph({
      spacing: { before: 160, after: 100 },
      children: [run(`${donnees.length} événement(s)  ·  Montant total (hors annulés) : ${somme((r) => r.totalFige)}  ·  Avances : ${somme((r) => r.montantPaye)}  ·  Reste : ${somme((r) => r.soldeRestant)}`, { gras: true, taille: 8, couleur: BORDEAUX })],
    }),
    new Paragraph({
      spacing: { after: 100 },
      children: [run('POINT À VÉRIFIER AVANT CHAQUE ÉVÉNEMENT :   ', { gras: true, taille: 7.8 }), ...POINTS_A_VERIFIER.flatMap((p) => [run('☐ ', { taille: 7.8, couleur: GRIS }), run(`${p}      `, { taille: 7.8 })])],
    }),
    new Paragraph({ children: [run('Consigne : ', { gras: true }), run(CONSIGNE)] }),
  ];

  const edition = `Éditée le ${formatDate(new Date())} à ${heureLocale(new Date())}`;
  const doc = new Document({
    creator: etablissement,
    title: 'Fiche de suivi des événements',
    styles: { default: { document: { run: { font: POLICE } } } },
    sections: [
      {
        properties: {
          page: {
            size: { orientation: PageOrientation.LANDSCAPE, width: tw(595.28), height: tw(841.89) },
            margin: { top: tw(22), bottom: tw(36), left: tw(28), right: tw(28), footer: tw(14) },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                children: [
                  run(`${etablissement}  •  Fiche de suivi des événements  •  ${edition}        Page `, { taille: 7, couleur: GRIS }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 14, color: GRIS, font: POLICE }),
                  run(' / ', { taille: 7, couleur: GRIS }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 14, color: GRIS, font: POLICE }),
                ],
              }),
            ],
          }),
        },
        children: [enteteTitre, new Paragraph({ spacing: { after: 120 }, children: [] }), tableau, ...pied],
      },
    ],
  });
  return Packer.toBuffer(doc);
}
