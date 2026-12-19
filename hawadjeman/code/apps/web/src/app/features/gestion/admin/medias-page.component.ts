import { CommonModule } from '@angular/common';
import { HttpEventType } from '@angular/common/http';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, messageErreur } from '../../../core/api.service';
import { Catalogue, EmplacementMedia, Media } from '../../../core/models';

interface Envoi {
  nom: string;
  progression: number;
  erreur?: string;
}

/** Photos et vidéos du site : bannière d'accueil, espaces, types d'événements, galerie ; textes de l'accueil. */
@Component({
  selector: 'app-medias-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-head">
      <div><h1>Photos &amp; vitrine</h1><p>Les photos sont redimensionnées automatiquement (3 tailles, format WebP) : envoyez-les telles quelles depuis le téléphone ou l'appareil photo.</p></div>
    </div>
    <div class="chips" style="margin-bottom: 14px">
      <button class="chip" *ngFor="let e of emplacements" [class.on]="emplacement === e.code" (click)="choisir(e.code)">{{ e.nom }}</button>
      <button class="chip" [class.on]="emplacement === null" (click)="emplacement = null">Textes de l'accueil</button>
    </div>
    <div class="alert alert-error" *ngIf="erreur">{{ erreur }}</div>
    <div class="alert alert-ok" *ngIf="message">{{ message }}</div>

    <ng-container *ngIf="emplacement">
      <section class="card" style="margin-bottom: 14px">
        <p class="muted small" style="margin-top: 0">{{ aide[emplacement] }}</p>
        <div class="grid-3" *ngIf="emplacement === 'ZONE' || emplacement === 'TYPE_EVENEMENT'">
          <div *ngIf="emplacement === 'ZONE'">
            <label>Espace</label>
            <select [(ngModel)]="zoneId" (change)="filtrer()"><option *ngFor="let z of cat?.zones" [value]="z.id">{{ z.nom }}</option></select>
          </div>
          <div *ngIf="emplacement === 'TYPE_EVENEMENT'">
            <label>Type d'événement</label>
            <select [(ngModel)]="typeId" (change)="filtrer()"><option *ngFor="let t of cat?.types" [value]="t.id">{{ t.nom }}</option></select>
          </div>
        </div>
        <label class="depot" [class.survol]="survol" (dragover)="$event.preventDefault(); survol = true" (dragleave)="survol = false" (drop)="deposer($event)">
          <input type="file" multiple [accept]="accepte" (change)="choisirFichiers($event)" hidden />
          <strong>Glissez vos photos ici</strong> ou cliquez pour choisir
          <span class="muted small">JPEG, PNG, WebP · 15 Mo max{{ emplacement === 'HERO' || emplacement === 'GALERIE' ? ' · vidéos MP4/WebM 80 Mo max' : '' }}</span>
        </label>
        <div *ngFor="let e of envois" class="envoi small">
          <span>{{ e.nom }}</span>
          <span *ngIf="!e.erreur">{{ e.progression < 100 ? e.progression + ' %' : 'Traitement…' }}</span>
          <span *ngIf="e.erreur" class="ko">{{ e.erreur }}</span>
        </div>
      </section>

      <div class="empty card" *ngIf="!liste.length">Aucune photo ici pour l'instant. {{ emplacement === 'HERO' ? 'La vidéo par défaut est affichée.' : '' }}</div>
      <div class="medias">
        <article class="media card" *ngFor="let m of liste; let i = index; let premier = first; let dernier = last" [class.inactif]="!m.actif">
          <img *ngIf="m.type === 'IMAGE'" [src]="m.miniature" [alt]="m.texteAlt" loading="lazy" />
          <video *ngIf="m.type === 'VIDEO'" [src]="m.url" muted playsinline preload="metadata"></video>
          <div class="corps">
            <label>Description (lecteurs d'écran, référencement)</label>
            <input [(ngModel)]="m.texteAlt" maxlength="200" placeholder="Ex. : la salle décorée pour un mariage" />
            <label *ngIf="emplacement === 'GALERIE'" style="margin-top: 6px">Légende</label>
            <input *ngIf="emplacement === 'GALERIE'" [(ngModel)]="m.legende" maxlength="200" />
            <label class="check small" style="margin-top: 8px"><input type="checkbox" [(ngModel)]="m.actif" /> Visible sur le site</label>
            <div class="row actions">
              <button class="btn btn-outline btn-sm" [disabled]="premier" (click)="deplacer(i, -1)" title="Monter">↑</button>
              <button class="btn btn-outline btn-sm" [disabled]="dernier" (click)="deplacer(i, 1)" title="Descendre">↓</button>
              <button class="btn btn-emerald btn-sm" (click)="sauver(m)">Enregistrer</button>
              <button class="btn btn-sm btn-link ko" (click)="supprimer(m)">Supprimer</button>
            </div>
            <span class="muted small" *ngIf="m.largeur">{{ m.largeur }} × {{ m.hauteur }} px</span>
          </div>
        </article>
      </div>
    </ng-container>

    <section class="card textes" *ngIf="emplacement === null">
      <h3>Textes de la bannière d'accueil</h3>
      <div class="stack">
        <div><label>Sur-titre</label><input [(ngModel)]="textes['heroEyebrow']" maxlength="120" /></div>
        <div><label>Titre</label><input [(ngModel)]="textes['heroTitle']" maxlength="200" /></div>
        <div><label>Sous-titre</label><textarea rows="3" [(ngModel)]="textes['heroSubtitle']" maxlength="600"></textarea></div>
        <div><button class="btn btn-emerald" (click)="sauverTextes()">Enregistrer les textes</button></div>
      </div>
    </section>
  `,
  styles: [`
    .depot { display: grid; gap: 4px; place-items: center; text-align: center; border: 2px dashed #cfd7d4; border-radius: 12px; padding: 26px; cursor: pointer; margin: 12px 0 0; font-weight: 500; color: var(--hdp-text); }
    .depot.survol { border-color: var(--hdp-gold); background: #fffbf0; }
    .envoi { display: flex; justify-content: space-between; padding: 6px 2px; border-bottom: 1px solid #eef1f0; }
    .ko { color: var(--hdp-danger) !important; }
    .medias { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; }
    .media { padding: 0; overflow: hidden; }
    .media.inactif img, .media.inactif video { opacity: .4; }
    .media img, .media video { width: 100%; aspect-ratio: 3 / 2; object-fit: cover; display: block; background: #eef1f0; }
    .corps { padding: 12px; display: grid; gap: 4px; }
    .corps input { padding: 7px 9px; }
    .actions { margin-top: 8px; }
    .textes { max-width: 720px; }
  `],
})
export class MediasPageComponent implements OnInit {
  cat: Catalogue | null = null;
  emplacement: EmplacementMedia | null = 'HERO';
  emplacements: { code: EmplacementMedia; nom: string }[] = [
    { code: 'HERO', nom: 'Bannière d’accueil' },
    { code: 'ZONE', nom: 'Espaces' },
    { code: 'TYPE_EVENEMENT', nom: 'Types d’événements' },
    { code: 'GALERIE', nom: 'Galerie' },
  ];
  aide: Record<EmplacementMedia, string> = {
    HERO: 'Image ou vidéo plein écran en haut de la page d’accueil. Seul le premier élément visible est utilisé. Format paysage conseillé (au moins 1920 px de large).',
    ZONE: 'Photos de chaque espace : elles illustrent la page d’accueil et le choix de l’espace lors de la réservation. La première sert de vignette.',
    TYPE_EVENEMENT: 'Photos d’illustration par type d’événement (mariage, séminaire…).',
    GALERIE: 'Galerie de la page d’accueil. La première photo est affichée en grand.',
  };
  zoneId = '';
  typeId = '';
  tous: Media[] = [];
  liste: Media[] = [];
  envois: Envoi[] = [];
  survol = false;
  textes: Record<string, string> = {};
  erreur = '';
  message = '';

  constructor(private readonly api: ApiService) {}

  get accepte() {
    return this.emplacement === 'HERO' || this.emplacement === 'GALERIE' ? 'image/*,video/mp4,video/webm' : 'image/*';
  }

  ngOnInit() {
    this.api.catalogueAdmin().subscribe((c) => {
      this.cat = c;
      this.zoneId = c.zones[0]?.id ?? '';
      this.typeId = c.types[0]?.id ?? '';
      this.charger();
    });
    this.api.site().subscribe((s) => (this.textes = { ...s.textes }));
  }

  choisir(e: EmplacementMedia) {
    this.emplacement = e;
    this.envois = [];
    this.charger();
  }

  charger() {
    if (!this.emplacement) return;
    this.api.medias(this.emplacement).subscribe({ next: (l) => { this.tous = l; this.filtrer(); }, error: (e) => (this.erreur = messageErreur(e)) });
  }

  filtrer() {
    this.liste = this.tous.filter((m) =>
      this.emplacement === 'ZONE' ? m.zoneId === this.zoneId : this.emplacement === 'TYPE_EVENEMENT' ? m.typeEvenementId === this.typeId : true,
    );
  }

  deposer(ev: DragEvent) {
    ev.preventDefault();
    this.survol = false;
    if (ev.dataTransfer?.files) this.envoyer(Array.from(ev.dataTransfer.files));
  }

  choisirFichiers(ev: Event) {
    const input = ev.target as HTMLInputElement;
    if (input.files) this.envoyer(Array.from(input.files));
    input.value = '';
  }

  private envoyer(fichiers: File[]) {
    if (!this.emplacement) return;
    this.erreur = '';
    for (const f of fichiers) {
      const e: Envoi = { nom: f.name, progression: 0 };
      this.envois.unshift(e);
      this.api
        .televerser(f, {
          emplacement: this.emplacement,
          zoneId: this.emplacement === 'ZONE' ? this.zoneId : undefined,
          typeEvenementId: this.emplacement === 'TYPE_EVENEMENT' ? this.typeId : undefined,
        })
        .subscribe({
          next: (ev) => {
            if (ev.type === HttpEventType.UploadProgress) e.progression = Math.round((100 * ev.loaded) / (ev.total || f.size));
            if (ev.type === HttpEventType.Response) {
              this.envois = this.envois.filter((x) => x !== e);
              this.charger();
            }
          },
          error: (err) => (e.erreur = messageErreur(err)),
        });
    }
  }

  sauver(m: Media) {
    this.api.modifierMedia(m.id, { texteAlt: m.texteAlt, legende: m.legende, actif: m.actif }).subscribe({
      next: () => (this.message = 'Photo mise à jour.'),
      error: (e) => (this.erreur = messageErreur(e)),
    });
  }

  deplacer(i: number, sens: number) {
    const l = [...this.liste];
    [l[i], l[i + sens]] = [l[i + sens], l[i]];
    this.liste = l;
    this.api.ordreMedias(l.map((m) => m.id)).subscribe({ error: (e) => (this.erreur = messageErreur(e)) });
  }

  supprimer(m: Media) {
    if (!confirm('Supprimer définitivement cette photo ? Les fichiers seront effacés du stockage.')) return;
    this.api.supprimerMedia(m.id).subscribe({ next: () => this.charger(), error: (e) => (this.erreur = messageErreur(e)) });
  }

  sauverTextes() {
    const { heroEyebrow, heroTitle, heroSubtitle } = this.textes;
    this.api.majTextesSite({ heroEyebrow, heroTitle, heroSubtitle }).subscribe({
      next: () => (this.message = 'Textes enregistrés.'),
      error: (e) => (this.erreur = messageErreur(e)),
    });
  }
}
