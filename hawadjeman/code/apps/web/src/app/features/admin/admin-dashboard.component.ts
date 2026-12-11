import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import {
  PaymentMethod,
  Reservation,
  SiteContent,
} from '../../core/models/booking.models';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="container admin-layout">
      <!-- Sidebar modulaire -->
      <aside class="sidebar">
        <div class="sidebar-title">MODULES PHASE 1</div>
        <button
          class="side-item"
          [class.active]="activeTab === 'reservations'"
          (click)="activeTab = 'reservations'"
        >
          Réservations &amp; Suivi
        </button>
        <button
          class="side-item"
          [class.active]="activeTab === 'media'"
          (click)="openMediaTab()"
        >
          Vitrine &amp; Médias
        </button>

        <div class="sidebar-title mt-20">ÉVOLUTIONS PRÉVUES</div>
        <button class="side-item disabled" disabled>Personnel &amp; RH (Phase 2)</button>
        <button class="side-item disabled" disabled>Stock Matériel (Phase 2)</button>
        <button class="side-item disabled" disabled>Finances &amp; Caisse (Phase 3)</button>
      </aside>

      <!-- ONGLET 1 : RÉSERVATIONS & SUIVI -->
      <section class="admin-main" *ngIf="activeTab === 'reservations'">
        <div class="admin-header">
          <div>
            <h1>Suivi des Réservations</h1>
            <p>Gestion des blocs, acomptes 50 %, soldes et checklists équipements.</p>
          </div>
          <button class="btn btn-outline" (click)="loadReservations()">Actualiser</button>
        </div>

        <div class="kpi-grid">
          <div class="card kpi-card">
            <span>Total Réservations</span>
            <strong>{{ reservations.length }}</strong>
          </div>
          <div class="card kpi-card">
            <span>Total Encaissé</span>
            <strong class="text-green">{{ totalCollected | number:'1.0-0' }} FCFA</strong>
          </div>
          <div class="card kpi-card">
            <span>Reste à Encaisser (Soldes)</span>
            <strong class="text-gold">{{ totalBalanceDue | number:'1.0-0' }} FCFA</strong>
          </div>
        </div>

        <div class="card filter-bar">
          <select [(ngModel)]="statusFilter" (change)="loadReservations()">
            <option value="">Tous les statuts</option>
            <option value="PENDING_PAYMENT">En attente de paiement</option>
            <option value="DEPOSIT_PAID">Acompte 50 % payé</option>
            <option value="FULLY_PAID">Soldée</option>
            <option value="CANCELLED">Annulée</option>
          </select>
        </div>

        <div class="card table-card">
          <table *ngIf="reservations.length > 0; else emptyState">
            <thead>
              <tr>
                <th>Réf.</th>
                <th>Date</th>
                <th>Client</th>
                <th>Espaces</th>
                <th>Total / Payé / Solde</th>
                <th>Statut</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let r of reservations">
                <td><strong>{{ r.reference }}</strong></td>
                <td>{{ r.eventDate }}<br /><small>{{ r.startTime }}–{{ r.endTime }}</small></td>
                <td>{{ r.clientName }}<br /><small>{{ r.clientPhone }}</small></td>
                <td>{{ r.spaceCodes.join(' + ') }}</td>
                <td>
                  <strong>{{ r.totalAmount | number:'1.0-0' }}</strong><br />
                  <small>Payé : {{ r.amountPaid | number:'1.0-0' }} • Solde : {{ r.balanceDue | number:'1.0-0' }}</small>
                </td>
                <td>
                  <span class="badge" [ngClass]="statusClass(r.status)">{{ statusLabel(r.status) }}</span>
                </td>
                <td>
                  <button class="btn btn-outline btn-sm" (click)="selectReservation(r)">Gérer</button>
                </td>
              </tr>
            </tbody>
          </table>
          <ng-template #emptyState>
            <p class="empty-msg">Aucune réservation enregistrée pour le moment.</p>
          </ng-template>
        </div>

        <div class="card detail-panel" *ngIf="selected">
          <div class="detail-head">
            <h3>Fiche de suivi — {{ selected.reference }} ({{ selected.clientName }})</h3>
            <button class="btn btn-outline btn-sm" (click)="selected = null">Fermer</button>
          </div>

          <div class="detail-grid">
            <div>
              <h4>Équipements inclus à vérifier</h4>
              <div *ngFor="let item of selected.equipmentChecklist" class="check-row">
                <label class="checkbox-inline" [class.muted]="!item.applicable">
                  <input
                    type="checkbox"
                    [disabled]="!item.applicable"
                    [(ngModel)]="item.checked"
                    (change)="saveChecklist()"
                  />
                  <span>{{ item.label }}</span>
                </label>
              </div>
              <p class="notes-box" *ngIf="selected.notes">
                <strong>Notes client :</strong> {{ selected.notes }}
              </p>
            </div>

            <div>
              <h4>Enregistrer un règlement (Acompte / Solde)</h4>
              <label>Montant encaissé (FCFA)</label>
              <input type="number" min="1000" [(ngModel)]="manualAmount" />

              <label class="mt-8">Mode de règlement</label>
              <select [(ngModel)]="manualMethod">
                <option value="CASH">Espèces</option>
                <option value="ORANGE_MONEY">Orange Money</option>
                <option value="MOOV_MONEY">Moov Money</option>
                <option value="WAVE">Wave</option>
                <option value="BANK_TRANSFER">Virement bancaire</option>
                <option value="CHECK">Chèque</option>
              </select>

              <div class="detail-actions">
                <button
                  class="btn btn-emerald"
                  [disabled]="manualAmount <= 0 || selected.status === 'CANCELLED'"
                  (click)="recordManualPayment()"
                >
                  Enregistrer le paiement
                </button>
                <button
                  class="btn btn-outline"
                  *ngIf="selected.status !== 'CANCELLED'"
                  (click)="cancelSelected()"
                >
                  Annuler la réservation
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- ONGLET 2 : VITRINE & MÉDIAS (CONFIGURABLE SANS CODE) -->
      <section class="admin-main" *ngIf="activeTab === 'media'">
        <div class="admin-header">
          <div>
            <h1>Vitrine &amp; Médias</h1>
            <p>Configurez la vidéo d'accueil, les textes, les photos des espaces et la galerie.</p>
          </div>
        </div>

        <div *ngIf="mediaMessage" class="alert-success">{{ mediaMessage }}</div>
        <div *ngIf="mediaError" class="alert-error">{{ mediaError }}</div>

        <!-- Hero : Vidéo & Textes -->
        <div class="card media-section">
          <h3>1. Hero d'accueil (Vidéo &amp; Textes)</h3>
          <div class="detail-grid">
            <div>
              <label>Sur-titre (Localisation)</label>
              <input type="text" [(ngModel)]="siteContent.heroEyebrow" />

              <label class="mt-8">Titre principal</label>
              <input type="text" [(ngModel)]="siteContent.heroTitle" />

              <label class="mt-8">Sous-titre</label>
              <textarea rows="3" [(ngModel)]="siteContent.heroSubtitle"></textarea>

              <button class="btn btn-emerald mt-12" (click)="saveTexts()">
                Enregistrer les textes
              </button>
            </div>

            <div>
              <label>Vidéo d'arrière-plan (MP4 / WEBM — max 35 Mo)</label>
              <input type="file" accept="video/mp4,video/webm" (change)="onHeroVideoSelected($event)" />
              <div class="preview-box mt-12" *ngIf="siteContent.heroVideoUrl">
                <video
                  [src]="mediaUrl(siteContent.heroVideoUrl)"
                  muted
                  controls
                  class="preview-video"
                ></video>
              </div>
            </div>
          </div>
        </div>

        <!-- Photos des 3 Espaces -->
        <div class="card media-section">
          <h3>2. Photos des Espaces (Salle, Jardin, Shooting)</h3>
          <div class="spaces-media-grid">
            <div class="space-media-card" *ngFor="let sp of spaceMediaList">
              <strong>{{ sp.label }}</strong>
              <div class="space-preview" *ngIf="siteContent.spaceImages[sp.code]">
                <img [src]="mediaUrl(siteContent.spaceImages[sp.code])" [alt]="sp.label" />
              </div>
              <div class="space-preview empty-preview" *ngIf="!siteContent.spaceImages[sp.code]">
                Aucune photo configurée
              </div>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                (change)="onSpaceImageSelected($event, sp.code)"
              />
            </div>
          </div>
        </div>

        <!-- Galerie Photo -->
        <div class="card media-section">
          <h3>3. Galerie Photo du Complexe</h3>
          <div class="gallery-upload-row">
            <input
              type="text"
              [(ngModel)]="newGalleryCaption"
              placeholder="Légende de la photo (ex. Salle décorée pour mariage)"
            />
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              (change)="onGalleryPhotoSelected($event)"
            />
          </div>

          <div class="admin-gallery-grid mt-12" *ngIf="siteContent.gallery.length > 0">
            <div class="admin-gallery-item" *ngFor="let item of siteContent.gallery">
              <img [src]="mediaUrl(item.url)" [alt]="item.caption" />
              <div class="admin-gallery-meta">
                <span>{{ item.caption || 'Sans légende' }}</span>
                <button class="btn btn-outline btn-sm" (click)="deleteGalleryItem(item.id)">
                  Supprimer
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  `,
  styles: [`
    .admin-layout {
      display: grid;
      grid-template-columns: 230px minmax(0, 1fr);
      gap: 22px;
      align-items: start;
    }
    .admin-main { min-width: 0; }
    @media (max-width: 960px) {
      .admin-layout { grid-template-columns: 1fr; }
    }
    .sidebar {
      background: var(--hdp-emerald);
      color: #fff;
      padding: 18px;
      border-radius: 12px;
    }
    .sidebar-title {
      font-size: 11px;
      letter-spacing: 1.5px;
      color: var(--hdp-gold);
      font-weight: 700;
      margin-bottom: 10px;
    }
    .mt-20 { margin-top: 20px; }
    .mt-12 { margin-top: 12px; }
    .mt-8 { margin-top: 8px; }
    .side-item {
      width: 100%;
      text-align: left;
      padding: 10px 12px;
      border-radius: 8px;
      border: none;
      background: transparent;
      color: #dce7e3;
      font-weight: 600;
      font-size: 13.5px;
      cursor: pointer;
      margin-bottom: 6px;
    }
    .side-item.active { background: rgba(197, 165, 90, 0.22); color: var(--hdp-gold); }
    .side-item.disabled { opacity: 0.45; cursor: not-allowed; }

    .admin-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }
    .admin-header h1 { margin: 0; font-size: clamp(1.4rem, 3vw, 1.75rem); color: var(--hdp-emerald); }
    .admin-header p { margin: 4px 0 0; font-size: 13.5px; color: var(--hdp-muted); }

    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 14px;
      margin-bottom: 16px;
    }
    @media (max-width: 720px) {
      .kpi-grid { grid-template-columns: 1fr; }
    }
    .kpi-card span { display: block; font-size: 12.5px; color: var(--hdp-muted); }
    .kpi-card strong { font-size: 20px; color: var(--hdp-emerald); }
    .text-green { color: var(--hdp-success) !important; }
    .text-gold { color: var(--hdp-gold-dark) !important; }

    .filter-bar { margin-bottom: 16px; max-width: 300px; padding: 12px; }
    @media (max-width: 600px) { .filter-bar { max-width: 100%; } }
    .table-card { overflow-x: auto; margin-bottom: 18px; -webkit-overflow-scrolling: touch; }
    table { width: 100%; min-width: 680px; border-collapse: collapse; font-size: 13.5px; }
    th {
      text-align: left;
      padding: 10px;
      border-bottom: 2px solid var(--hdp-border);
      color: var(--hdp-emerald);
      white-space: nowrap;
    }
    td { padding: 10px; border-bottom: 1px solid #eef1ef; vertical-align: middle; }
    .btn-sm { padding: 6px 12px; font-size: 12.5px; }
    .empty-msg { color: var(--hdp-muted); text-align: center; padding: 20px 0; margin: 0; }

    .detail-panel { border-top: 4px solid var(--hdp-gold); }
    .detail-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }
    .detail-head h3 { margin: 0; color: var(--hdp-emerald); }
    .detail-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
    }
    @media (max-width: 768px) { .detail-grid { grid-template-columns: 1fr; } }
    .check-row { margin-bottom: 8px; }
    .checkbox-inline { display: flex; align-items: center; gap: 8px; cursor: pointer; }
    .checkbox-inline input { width: auto; }
    .muted { opacity: 0.5; }
    .notes-box { background: #f8f7f3; padding: 10px; border-radius: 6px; font-size: 13px; margin-top: 12px; }
    .detail-actions { display: flex; gap: 10px; margin-top: 14px; flex-wrap: wrap; }

    /* Onglet Médias */
    .media-section { margin-bottom: 18px; }
    .media-section h3 { margin: 0 0 14px; color: var(--hdp-emerald); }
    .preview-video { width: 100%; max-height: 210px; border-radius: 8px; background: #04241e; }
    .spaces-media-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 14px;
    }
    @media (max-width: 768px) { .spaces-media-grid { grid-template-columns: 1fr; } }
    .space-media-card {
      border: 1px solid var(--hdp-border);
      border-radius: 10px;
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .space-preview {
      height: 140px;
      border-radius: 8px;
      overflow: hidden;
      background: #eef2f0;
    }
    .space-preview img { width: 100%; height: 100%; object-fit: cover; }
    .empty-preview {
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--hdp-muted);
      font-size: 12.5px;
    }
    .gallery-upload-row {
      display: grid;
      grid-template-columns: 1.5fr 1fr;
      gap: 12px;
    }
    @media (max-width: 640px) { .gallery-upload-row { grid-template-columns: 1fr; } }
    .admin-gallery-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 14px;
    }
    @media (max-width: 768px) { .admin-gallery-grid { grid-template-columns: 1fr; } }
    .admin-gallery-item {
      border: 1px solid var(--hdp-border);
      border-radius: 10px;
      overflow: hidden;
      background: #fff;
    }
    .admin-gallery-item img { width: 100%; height: 140px; object-fit: cover; display: block; }
    .admin-gallery-meta {
      padding: 10px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      font-size: 12.5px;
    }
    .alert-success {
      background: #e3f5ec;
      color: #0b5e38;
      padding: 10px 14px;
      border-radius: 8px;
      margin-bottom: 14px;
      font-weight: 600;
      font-size: 13.5px;
    }
    .alert-error {
      background: #fdecea;
      color: #a61c1c;
      padding: 10px 14px;
      border-radius: 8px;
      margin-bottom: 14px;
      font-weight: 600;
      font-size: 13.5px;
    }
  `],
})
export class AdminDashboardComponent implements OnInit {
  activeTab: 'reservations' | 'media' = 'reservations';

  reservations: Reservation[] = [];
  statusFilter = '';
  selected: Reservation | null = null;
  manualAmount = 0;
  manualMethod: PaymentMethod = 'CASH';

  siteContent: SiteContent = {
    heroEyebrow: '',
    heroTitle: '',
    heroSubtitle: '',
    heroVideoUrl: '',
    spaceImages: { SALLE: '', JARDIN: '', SHOOTING: '' },
    gallery: [],
  };
  spaceMediaList = [
    { code: 'SALLE', label: 'Salle Prestige' },
    { code: 'JARDIN', label: 'Jardin Prestige' },
    { code: 'SHOOTING', label: 'Prestation Shooting' },
  ];
  newGalleryCaption = '';
  mediaMessage = '';
  mediaError = '';

  constructor(private readonly api: ApiService) {}

  ngOnInit(): void {
    this.loadReservations();
  }

  openMediaTab(): void {
    this.activeTab = 'media';
    this.loadSiteContent();
  }

  loadSiteContent(): void {
    this.api.getSiteContent().subscribe({
      next: (data) => {
        this.siteContent = {
          ...data,
          spaceImages: { SALLE: '', JARDIN: '', SHOOTING: '', ...(data.spaceImages || {}) },
          gallery: data.gallery || [],
        };
      },
      error: () => {
        this.mediaError = 'Impossible de charger la configuration vitrine.';
      },
    });
  }

  mediaUrl(url?: string): string {
    return this.api.resolveMediaUrl(url);
  }

  saveTexts(): void {
    this.mediaMessage = '';
    this.mediaError = '';
    this.api
      .updateSiteContent({
        heroEyebrow: this.siteContent.heroEyebrow,
        heroTitle: this.siteContent.heroTitle,
        heroSubtitle: this.siteContent.heroSubtitle,
      })
      .subscribe({
        next: (updated) => {
          this.siteContent = updated;
          this.mediaMessage = 'Textes de la vitrine enregistrés.';
        },
        error: () => (this.mediaError = 'Erreur lors de la sauvegarde des textes.'),
      });
  }

  onHeroVideoSelected(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.mediaMessage = 'Upload de la vidéo en cours...';
    this.mediaError = '';
    this.api.uploadMedia(file).subscribe({
      next: (res) => {
        this.api.updateSiteContent({ heroVideoUrl: res.url }).subscribe((updated) => {
          this.siteContent = updated;
          this.mediaMessage = 'Vidéo Hero mise à jour avec succès !';
        });
      },
      error: (err) => {
        this.mediaMessage = '';
        this.mediaError = err?.error?.message || 'Erreur lors de l’upload vidéo.';
      },
    });
  }

  onSpaceImageSelected(event: Event, code: string): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.mediaMessage = `Upload photo ${code} en cours...`;
    this.mediaError = '';
    this.api.uploadMedia(file).subscribe({
      next: (res) => {
        const spaceImages = { ...this.siteContent.spaceImages, [code]: res.url };
        this.api.updateSiteContent({ spaceImages }).subscribe((updated) => {
          this.siteContent = updated;
          this.mediaMessage = `Photo de l'espace ${code} mise à jour !`;
        });
      },
      error: (err) => {
        this.mediaMessage = '';
        this.mediaError = err?.error?.message || 'Erreur lors de l’upload image.';
      },
    });
  }

  onGalleryPhotoSelected(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.mediaMessage = 'Ajout à la galerie en cours...';
    this.mediaError = '';
    this.api.uploadMedia(file).subscribe({
      next: (res) => {
        this.api.addGalleryItem(res.url, this.newGalleryCaption).subscribe((updated) => {
          this.siteContent = updated;
          this.newGalleryCaption = '';
          this.mediaMessage = 'Photo ajoutée à la galerie !';
        });
      },
      error: (err) => {
        this.mediaMessage = '';
        this.mediaError = err?.error?.message || 'Erreur lors de l’upload galerie.';
      },
    });
  }

  deleteGalleryItem(id: string): void {
    this.api.removeGalleryItem(id).subscribe((updated) => {
      this.siteContent = updated;
      this.mediaMessage = 'Photo retirée de la galerie.';
    });
  }

  loadReservations(): void {
    this.api.getReservations({ status: this.statusFilter || undefined }).subscribe({
      next: (data) => (this.reservations = data),
    });
  }

  get totalCollected(): number {
    return this.reservations
      .filter((r) => r.status !== 'CANCELLED')
      .reduce((sum, r) => sum + r.amountPaid, 0);
  }

  get totalBalanceDue(): number {
    return this.reservations
      .filter((r) => r.status !== 'CANCELLED')
      .reduce((sum, r) => sum + r.balanceDue, 0);
  }

  selectReservation(r: Reservation): void {
    this.selected = JSON.parse(JSON.stringify(r));
    this.manualAmount = r.balanceDue > 0 ? r.balanceDue : r.depositRequired;
  }

  saveChecklist(): void {
    if (!this.selected) return;
    this.api
      .updateChecklist(
        this.selected._id,
        this.selected.equipmentChecklist.map((i) => ({ key: i.key, checked: i.checked })),
      )
      .subscribe((updated) => {
        this.selected = updated;
        this.loadReservations();
      });
  }

  recordManualPayment(): void {
    if (!this.selected) return;
    this.api
      .recordManualPayment({
        reservationId: this.selected._id,
        amount: Number(this.manualAmount),
        method: this.manualMethod,
      })
      .subscribe((res) => {
        this.selected = res.reservation;
        this.manualAmount = res.reservation.balanceDue;
        this.loadReservations();
      });
  }

  cancelSelected(): void {
    if (!this.selected) return;
    this.api.cancelReservation(this.selected._id).subscribe((updated) => {
      this.selected = updated;
      this.loadReservations();
    });
  }

  statusLabel(status: Reservation['status']): string {
    const labels: Record<Reservation['status'], string> = {
      PENDING_PAYMENT: 'En attente',
      DEPOSIT_PAID: 'Acompte 50 %',
      FULLY_PAID: 'Soldée',
      COMPLETED: 'Terminée',
      CANCELLED: 'Annulée',
    };
    return labels[status] || status;
  }

  statusClass(status: Reservation['status']): string {
    switch (status) {
      case 'PENDING_PAYMENT': return 'badge-pending';
      case 'DEPOSIT_PAID': return 'badge-deposit';
      case 'FULLY_PAID':
      case 'COMPLETED': return 'badge-paid';
      case 'CANCELLED': return 'badge-cancelled';
    }
  }
}
