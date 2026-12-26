import { logo } from '../../common/logo';

/** Briques de mise en page de la « Facture – Contrat de réservation » (modèle papier de l'établissement). */

export const BORDEAUX = '#641D2F';
const OR = '#C5A75F';
const ROSE = '#F7F1F1';
export const CREME = '#F4ECD8';
const TEXTE = '#2B2226';
const GRIS = '#7A7074';
const FILET = '#DDD5D3';

const X = 50;
const HAUT = 62;
const RESERVE_BAS = 58;

export interface Champ {
  libelle: string;
  valeur: string;
}

export interface LigneTableau {
  cellules: string[];
  gras?: boolean;
  fond?: string;
}

/** Dessine les blocs du document l'un sous l'autre et gère les changements de page. */
export class MiseEnPage {
  readonly largeur: number;

  constructor(private readonly doc: PDFKit.PDFDocument) {
    this.largeur = doc.page.width - 2 * X;
    doc.on('pageAdded', () => this.debutPage());
    this.debutPage();
  }

  private get bas() {
    return this.doc.page.height - RESERVE_BAS;
  }

  /** Filet doré en haut de chaque page. */
  private debutPage() {
    this.doc.moveTo(X, 40).lineTo(X + this.largeur, 40).lineWidth(1.2).strokeColor(OR).stroke();
    this.doc.x = X;
    this.doc.y = HAUT;
  }

  /** Passe à la page suivante si le bloc ne tient pas sur la page. */
  place(hauteur: number) {
    if (this.doc.y + hauteur > this.bas) this.doc.addPage();
  }

  /** Laisse un espace vertical. */
  espace(h: number) {
    this.doc.y += h;
  }

  /**
   * Logo (ou, à défaut, nom de l'établissement), slogan et bandeau bordeaux de la première page.
   * Le logo contient déjà le nom : on ne le répète pas en texte.
   */
  entete(nom: string, slogan: string, bandeau: string, image: Buffer | null = logo('clair'), hauteurLogo = 78) {
    const { doc, largeur } = this;
    if (image) {
      const { width, height } = (doc as any).openImage(image) as { width: number; height: number };
      const l = (hauteurLogo * width) / height;
      doc.image(image, X + (largeur - l) / 2, doc.y - 8, { height: hauteurLogo });
      doc.y += hauteurLogo - 2;
    } else {
      doc.font('Helvetica-Bold').fontSize(20).fillColor(BORDEAUX).text(nom, X, doc.y, { width: largeur, align: 'center' });
    }
    doc.font('Helvetica-Oblique').fontSize(9).fillColor(OR).text(slogan, X, doc.y, { width: largeur, align: 'center' });
    const y = doc.y + 9;
    doc.rect(X, y, largeur, 28).fillAndStroke(BORDEAUX, OR);
    doc.font('Helvetica-Bold').fontSize(12).fillColor('#FFFFFF').text(bandeau, X, y + 9, { width: largeur, align: 'center' });
    doc.y = y + 28;
  }

  /** Titre de rubrique ; `suite` = hauteur à garder avec le titre pour ne pas le laisser seul en bas de page. */
  titre(texte: string, suite = 50) {
    this.place(26 + suite);
    this.doc.font('Helvetica-Bold').fontSize(10.5).fillColor(BORDEAUX).text(texte, X + 5, this.doc.y + 10, { width: this.largeur - 10 });
    this.doc.y += 4;
  }

  /** Écrit « Libellé : valeur », le libellé en gras. */
  private riche(c: Champ, x: number, y: number, largeur: number) {
    this.doc.font('Helvetica-Bold').fontSize(8.5).fillColor(TEXTE).text(`${c.libelle} : `, x, y, { width: largeur, continued: true });
    this.doc.font('Helvetica').text(c.valeur);
  }

  /** Hauteur que prendra un champ dans la largeur donnée. */
  private hauteurChamp(c: Champ, largeur: number) {
    // Mesure en gras (plus large) : la hauteur n'est jamais sous-estimée.
    return this.doc.font('Helvetica-Bold').fontSize(8.5).heightOfString(`${c.libelle} : ${c.valeur}`, { width: largeur });
  }

  /** Cadre de champs : une ligne d'un champ prend toute la largeur, une ligne de deux champs est coupée en deux. */
  champs(lignes: Champ[][], teinte = false) {
    const { doc, largeur } = this;
    const hauteurs = lignes.map((l) => Math.max(...l.map((c) => this.hauteurChamp(c, largeur / l.length - 16))) + 11);
    const total = hauteurs.reduce((a, b) => a + b, 0);
    this.place(total);
    const y0 = doc.y;
    if (teinte) doc.rect(X, y0, largeur, total).fill(ROSE);
    let y = y0;
    lignes.forEach((l, i) => {
      const l1 = largeur / l.length;
      if (i && !teinte) this.filet(X, y, X + largeur, y);
      if (l.length === 2 && !teinte) this.filet(X + l1, y, X + l1, y + hauteurs[i]);
      l.forEach((c, j) => this.riche(c, X + 8 + j * l1, y + 6, l1 - 16));
      y += hauteurs[i];
    });
    doc.rect(X, y0, largeur, total).lineWidth(0.8).strokeColor(OR).stroke();
    doc.y = y0 + total;
  }

  /** Tableau à en-tête bordeaux ; l'en-tête est répété si le tableau change de page. */
  tableau(entetes: string[], proportions: number[], lignes: LigneTableau[], alignements?: ('left' | 'right')[]) {
    const { doc, largeur } = this;
    const l = proportions.map((p) => p * largeur);
    const xs = l.map((_, i) => X + l.slice(0, i).reduce((a, b) => a + b, 0));
    // Par défaut : 1re colonne à gauche, montants à droite.
    const aligner = (i: number) => alignements?.[i] ?? (i ? 'right' : 'left');
    const ecrire = (cellules: string[], y: number) =>
      cellules.forEach((t, i) => doc.text(t, xs[i] + 8, y + 6, { width: l[i] - 16, align: aligner(i) }));
    const entete = () => {
      const y = doc.y;
      doc.rect(X, y, largeur, 22).fillAndStroke(BORDEAUX, OR);
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#FFFFFF');
      ecrire(entetes, y + 1);
      doc.y = y + 22;
    };
    entete();
    for (const ligne of lignes) {
      const police = ligne.gras ? 'Helvetica-Bold' : 'Helvetica';
      doc.font(police).fontSize(8.5);
      const h = Math.max(...ligne.cellules.map((t, i) => doc.heightOfString(t || ' ', { width: l[i] - 16 }))) + 11;
      if (doc.y + h > this.bas) {
        doc.addPage();
        entete();
      }
      const y = doc.y;
      if (ligne.fond) doc.rect(X, y, largeur, h).fill(ligne.fond);
      xs.slice(1).forEach((x) => this.filet(x, y, x, y + h));
      this.filet(X, y + h, X + largeur, y + h);
      doc.moveTo(X, y).lineTo(X, y + h).moveTo(X + largeur, y).lineTo(X + largeur, y + h).lineWidth(0.8).strokeColor(OR).stroke();
      doc.font(police).fontSize(8.5).fillColor(TEXTE);
      ecrire(ligne.cellules, y);
      doc.y = y + h;
    }
    doc.moveTo(X, doc.y).lineTo(X + largeur, doc.y).lineWidth(0.8).strokeColor(OR).stroke();
  }

  /** Paragraphe, avec un début en gras facultatif. */
  paragraphe(texte: string, gras = '') {
    const { doc } = this;
    const width = this.largeur - 10;
    const h = doc.font('Helvetica-Bold').fontSize(8.5).heightOfString(gras + texte, { width, lineGap: 1.5 });
    // Un texte plus long qu'une page est laissé au découpage automatique de PDFKit.
    if (h < this.bas - HAUT) this.place(h);
    doc.fillColor(TEXTE);
    if (gras) doc.text(gras, X + 5, doc.y, { width, lineGap: 1.5, continued: true });
    doc.font('Helvetica');
    if (gras) doc.text(texte, { width, lineGap: 1.5 });
    else doc.text(texte, X + 5, doc.y, { width, lineGap: 1.5 });
    doc.y += 5;
  }

  /** Petit titre suivi d'une liste à puces. */
  puces(titre: string, elements: string[]) {
    this.place(30);
    this.doc.font('Helvetica-Bold').fontSize(8.5).fillColor(TEXTE).text(titre, X + 5, this.doc.y + 2, { width: this.largeur - 10 });
    this.doc.y += 3;
    for (const e of elements) this.paragraphe(e, '•  ');
  }

  /** Texte important sur fond crème. */
  encadre(texte: string) {
    const { doc, largeur } = this;
    const h = doc.font('Helvetica-Bold').fontSize(8.5).heightOfString(texte, { width: largeur - 20, lineGap: 1.5 }) + 16;
    this.place(h + 6);
    const y = doc.y + 4;
    doc.rect(X, y, largeur, h).lineWidth(0.8).fillAndStroke(CREME, OR);
    doc.fillColor(BORDEAUX).text(texte, X + 10, y + 8, { width: largeur - 20, lineGap: 1.5 });
    doc.y = y + h;
  }

  /** Cadre de signatures : l'établissement à gauche, le client à droite. */
  signatures(gauche: { titre: string; champs: string[]; mention: string }, droite: { titre: string; champs: string[]; mention: string }) {
    const { doc, largeur } = this;
    const h = 135;
    this.place(h);
    const y = doc.y;
    const l = largeur / 2;
    doc.rect(X, y, largeur, 24).fill(ROSE);
    [gauche, droite].forEach((b, i) => {
      const x = X + i * l;
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor(TEXTE).text(b.titre, x, y + 8, { width: l, align: 'center' });
      doc.font('Helvetica');
      b.champs.forEach((c, j) => doc.text(c, x + 8, y + 32 + j * 15, { width: l - 16, height: 11, ellipsis: true }));
      doc.text(b.mention, x + 8, y + 66, { width: l - 16 });
    });
    this.filet(X, y + 24, X + largeur, y + 24);
    this.filet(X + l, y, X + l, y + h);
    doc.rect(X, y, largeur, h).lineWidth(0.8).strokeColor(OR).stroke();
    doc.y = y + h;
  }

  /** Pied de page numéroté, à appeler une fois tout le contenu écrit (document créé avec bufferPages). */
  piedsDePage(texte: string) {
    const { doc } = this;
    const { start, count } = doc.bufferedPageRange();
    for (let i = start; i < start + count; i++) {
      doc.switchToPage(i);
      doc.page.margins.bottom = 0; // sinon PDFKit ajoute une page en écrivant sous la marge
      const y = doc.page.height - 38;
      doc.font('Helvetica').fontSize(7.5).fillColor(GRIS);
      doc.text(texte, X, y, { width: this.largeur * 0.8, lineBreak: false });
      doc.text(`Page ${i + 1} / ${count}`, X, y, { width: this.largeur, align: 'right', lineBreak: false });
    }
  }

  /** Fine ligne grise de séparation. */
  private filet(x1: number, y1: number, x2: number, y2: number) {
    this.doc.moveTo(x1, y1).lineTo(x2, y2).lineWidth(0.5).strokeColor(FILET).stroke();
  }
}

/** Découpe « 1. Réservation. Toute réservation… » en articles ; un texte libre reste tel quel. */
export function articles(texte: string): { titre: string; corps: string }[] {
  return texte
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const m = l.match(/^(\d+)\s*[.)]\s*([^.]{2,60})\.\s+(.+)$/);
      return m ? { titre: `Article ${m[1]} – ${m[2]}. `, corps: m[3] } : { titre: '', corps: l };
    });
}
