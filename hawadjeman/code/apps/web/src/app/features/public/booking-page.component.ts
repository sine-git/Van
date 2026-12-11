import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import {
  MobileMoneyMethod,
  Reservation,
  SpaceAvailability,
} from '../../core/models/booking.models';

@Component({
  selector: 'app-booking-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="container">
      <section class="hero">
        <span class="hero-tag">KALABAN ADÉKÉNÉ • BAMAKO</span>
        <h1>Réservez votre espace chez Hawa Djeman Prestige</h1>
        <p>
          Choisissez votre date, combinez nos espaces (Salle, Jardin, Shooting) et sécurisez votre
          événement avec un acompte de 50 % via Mobile Money.
        </p>
      </section>

      <div *ngIf="errorMessage" class="alert-error">{{ errorMessage }}</div>
      <div *ngIf="successMessage" class="alert-success">{{ successMessage }}</div>

      <div class="booking-grid">
        <!-- Colonne gauche : Formulaire -->
        <div class="booking-form-col">
          <!-- Étape 1 : Date & Blocs -->
          <div class="card section-card">
            <h2>1. Date &amp; Choix des Espaces</h2>
            <div class="row-2">
              <div>
                <label>Date de l'événement *</label>
                <input type="date" [(ngModel)]="eventDate" (change)="loadAvailability()" />
              </div>
              <div class="row-2">
                <div>
                  <label>De</label>
                  <input type="time" [(ngModel)]="startTime" />
                </div>
                <div>
                  <label>À</label>
                  <input type="time" [(ngModel)]="endTime" />
                </div>
              </div>
            </div>

            <div class="spaces-grid" *ngIf="spaces.length > 0">
              <div
                *ngFor="let space of spaces"
                class="space-card"
                [class.selected]="isSelected(space.code)"
                [class.unavailable]="!space.available"
                (click)="toggleSpace(space)"
              >
                <div class="space-head">
                  <strong>{{ space.name }}</strong>
                  <span class="space-status" [class.ok]="space.available" [class.ko]="!space.available">
                    {{ space.available ? 'Disponible' : 'Indisponible' }}
                  </span>
                </div>
                <div class="space-price">{{ space.basePrice | number:'1.0-0' }} FCFA</div>
                <p class="space-desc">{{ space.description }}</p>
                <div class="space-meta" *ngIf="space.includedEquipments.length > 0">
                  Inclus : {{ space.includedEquipments.join(' • ') }}
                </div>
              </div>
            </div>
          </div>

          <!-- Étape 2 : Infos client & logistique -->
          <div class="card section-card">
            <h2>2. Informations Client &amp; Logistique</h2>
            <div class="row-2">
              <div>
                <label>Nom &amp; Prénom *</label>
                <input type="text" [(ngModel)]="clientName" placeholder="Ex. Aminata Traoré" />
              </div>
              <div>
                <label>Téléphone / WhatsApp *</label>
                <input type="tel" [(ngModel)]="clientPhone" placeholder="Ex. 70 00 00 00" />
              </div>
            </div>

            <div class="row-2 mt-12">
              <div>
                <label>Type d'événement *</label>
                <select [(ngModel)]="eventType">
                  <option value="Mariage">Mariage</option>
                  <option value="Baptême">Baptême</option>
                  <option value="Conférence / Séminaire">Conférence / Séminaire</option>
                  <option value="Anniversaire / Gala">Anniversaire / Gala</option>
                  <option value="Shooting Photo / Vidéo">Shooting Photo / Vidéo</option>
                  <option value="Autre">Autre</option>
                </select>
              </div>
              <div>
                <label>Nombre d'invités prévus</label>
                <input type="number" min="0" [(ngModel)]="guestCount" />
              </div>
            </div>

            <!-- Traiteur -->
            <div class="catering-box mt-16">
              <label class="checkbox-inline">
                <input type="checkbox" [(ngModel)]="cateringEnabled" />
                <span>Ajouter le service traiteur (optionnel)</span>
              </label>
              <div class="row-2 mt-12" *ngIf="cateringEnabled">
                <div>
                  <label>Nombre de personnes (Traiteur)</label>
                  <input type="number" min="1" [(ngModel)]="cateringGuests" />
                </div>
                <div>
                  <label>Tarif par personne (FCFA)</label>
                  <input type="number" min="0" step="500" [(ngModel)]="cateringPricePerGuest" />
                </div>
              </div>
            </div>

            <div class="mt-12">
              <label>Notes / Demandes particulières</label>
              <textarea rows="3" [(ngModel)]="notes" placeholder="Disposition souhaitée, horaires d'installation, demandes spéciales..."></textarea>
            </div>
          </div>
        </div>

        <!-- Colonne droite : Récapitulatif & Paiement Mobile Money -->
        <div class="booking-summary-col">
          <div class="card summary-card">
            <h3>Récapitulatif du Devis</h3>
            <div class="summary-line">
              <span>Date</span>
              <strong>{{ eventDate }} ({{ startTime }} – {{ endTime }})</strong>
            </div>
            <div class="summary-line">
              <span>Espaces ({{ selectedCodes.length }})</span>
              <strong>{{ spacesSubtotal | number:'1.0-0' }} FCFA</strong>
            </div>
            <div class="summary-line" *ngIf="cateringEnabled">
              <span>Traiteur ({{ cateringGuests }} × {{ cateringPricePerGuest | number:'1.0-0' }})</span>
              <strong>{{ cateringTotal | number:'1.0-0' }} FCFA</strong>
            </div>

            <hr />

            <div class="summary-total">
              <span>Montant Total</span>
              <strong>{{ totalAmount | number:'1.0-0' }} FCFA</strong>
            </div>
            <div class="summary-deposit">
              <span>Acompte requis (50 %)</span>
              <strong>{{ depositRequired | number:'1.0-0' }} FCFA</strong>
            </div>

            <button
              *ngIf="!createdReservation"
              class="btn btn-gold full-width mt-16"
              [disabled]="isSubmitting || selectedCodes.length === 0 || !clientName || !clientPhone"
              (click)="submitReservation()"
            >
              {{ isSubmitting ? 'Verrouillage en cours...' : 'Réserver & Passer au Paiement' }}
            </button>

            <!-- Paiement Mobile Money après création -->
            <div *ngIf="createdReservation" class="payment-box mt-16">
              <div class="ref-banner">
                Référence : <strong>{{ createdReservation.reference }}</strong><br />
                <span>Blocs verrouillés pendant 15 min</span>
              </div>

              <label class="mt-12">Opérateur Mobile Money</label>
              <select [(ngModel)]="mmMethod">
                <option value="ORANGE_MONEY">Orange Money</option>
                <option value="MOOV_MONEY">Moov Money</option>
                <option value="WAVE">Wave</option>
              </select>

              <label class="mt-12">Numéro Mobile Money</label>
              <input type="tel" [(ngModel)]="mmPhone" placeholder="Ex. 70 00 00 00" />

              <label class="mt-12">Montant à régler maintenant (FCFA)</label>
              <input type="number" min="1000" [(ngModel)]="mmAmount" />
              <small class="hint">
                Vous pouvez régler l'acompte de 50 % ou fractionner en plusieurs versements.
              </small>

              <button
                *ngIf="!pendingProviderRef"
                class="btn btn-emerald full-width mt-12"
                [disabled]="isPaying"
                (click)="initiateMobileMoney()"
              >
                {{ isPaying ? 'Initiation...' : 'Payer par Mobile Money' }}
              </button>

              <div *ngIf="pendingProviderRef" class="sim-box mt-12">
                <p><strong>Simulateur local Mobile Money</strong></p>
                <p class="hint">Réf. transaction : {{ pendingProviderRef }}</p>
                <div class="row-2">
                  <button class="btn btn-gold" (click)="simulateWebhook('SUCCEEDED')">
                    Valider Paiement
                  </button>
                  <button class="btn btn-outline" (click)="simulateWebhook('FAILED')">
                    Simuler Échec
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .hero {
      background: linear-gradient(135deg, var(--hdp-emerald) 0%, var(--hdp-emerald-light) 100%);
      color: #fff;
      padding: clamp(20px, 4vw, 28px) clamp(18px, 4vw, 30px);
      border-radius: 14px;
      border-bottom: 4px solid var(--hdp-gold);
      margin-bottom: 22px;
    }
    .hero-tag {
      font-size: 11px;
      letter-spacing: 2px;
      color: var(--hdp-gold);
      font-weight: 700;
    }
    .hero h1 { margin: 6px 0 8px; font-size: clamp(1.5rem, 3.8vw, 2rem); }
    .hero p { margin: 0; color: #d5e2de; max-width: 760px; font-size: 14px; }

    .booking-grid {
      display: grid;
      grid-template-columns: 1.65fr 1fr;
      gap: 20px;
      align-items: start;
    }
    .booking-form-col, .booking-summary-col { min-width: 0; }
    @media (max-width: 960px) {
      .booking-grid { grid-template-columns: 1fr; }
      .summary-card { position: static !important; }
    }
    .section-card { margin-bottom: 20px; }
    .section-card h2 {
      margin: 0 0 16px;
      font-size: clamp(1.2rem, 2.6vw, 1.45rem);
      color: var(--hdp-emerald);
      border-left: 4px solid var(--hdp-gold);
      padding-left: 10px;
    }
    .row-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .spaces-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      margin-top: 16px;
    }
    @media (max-width: 1024px) {
      .spaces-grid { grid-template-columns: repeat(2, 1fr); }
    }
    @media (max-width: 640px) {
      .spaces-grid, .row-2 { grid-template-columns: 1fr; }
    }
    .space-card {
      border: 2px solid var(--hdp-border);
      border-radius: 10px;
      padding: 14px;
      cursor: pointer;
      transition: all 0.15s ease;
      background: #fff;
    }
    .space-card:hover:not(.unavailable) { border-color: var(--hdp-gold); }
    .space-card.selected {
      border-color: var(--hdp-emerald);
      background: #f3f9f6;
      box-shadow: 0 0 0 2px rgba(197, 165, 90, 0.35);
    }
    .space-card.unavailable {
      opacity: 0.5;
      cursor: not-allowed;
      background: #f5f5f5;
    }
    .space-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 6px;
    }
    .space-status {
      font-size: 11px;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: 10px;
    }
    .space-status.ok { background: #e3f5ec; color: #0b5e38; }
    .space-status.ko { background: #fdecea; color: #a61c1c; }
    .space-price {
      color: var(--hdp-gold-dark);
      font-weight: 800;
      font-size: 16px;
      margin: 6px 0;
    }
    .space-desc { font-size: 12.5px; color: var(--hdp-muted); margin: 0 0 8px; }
    .space-meta { font-size: 11.5px; color: var(--hdp-emerald); font-weight: 600; }

    .catering-box {
      background: #faf8f2;
      border: 1px solid #e7dec6;
      padding: 12px 14px;
      border-radius: 8px;
    }
    .checkbox-inline {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0;
      cursor: pointer;
    }
    .checkbox-inline input { width: auto; }

    .summary-card { position: sticky; top: 90px; }
    .summary-card h3 { margin: 0 0 14px; color: var(--hdp-emerald); }
    .summary-line, .summary-total, .summary-deposit {
      display: flex;
      justify-content: space-between;
      margin-bottom: 8px;
      font-size: 14px;
    }
    .summary-total { font-size: 17px; color: var(--hdp-emerald); }
    .summary-deposit { font-size: 15px; color: var(--hdp-gold-dark); }
    .full-width { width: 100%; }
    .mt-12 { margin-top: 12px; }
    .mt-16 { margin-top: 16px; }
    .ref-banner {
      background: #eef6f3;
      border: 1px solid #c6dfd6;
      padding: 10px;
      border-radius: 8px;
      font-size: 13px;
      color: var(--hdp-emerald);
    }
    .sim-box {
      background: #fff9eb;
      border: 1px dashed var(--hdp-gold);
      padding: 12px;
      border-radius: 8px;
    }
    .hint { font-size: 12px; color: var(--hdp-muted); display: block; margin-top: 4px; }
    .alert-error {
      background: #fdecea;
      color: #a61c1c;
      padding: 12px 16px;
      border-radius: 8px;
      margin-bottom: 16px;
      font-weight: 600;
    }
    .alert-success {
      background: #e3f5ec;
      color: #0b5e38;
      padding: 12px 16px;
      border-radius: 8px;
      margin-bottom: 16px;
      font-weight: 600;
    }
  `],
})
export class BookingPageComponent implements OnInit {
  eventDate = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  startTime = '10:00';
  endTime = '23:00';

  spaces: SpaceAvailability[] = [];
  selectedCodes: string[] = [];

  clientName = '';
  clientPhone = '';
  eventType = 'Mariage';
  guestCount = 150;

  cateringEnabled = false;
  cateringGuests = 150;
  cateringPricePerGuest = 10000;
  notes = '';

  isSubmitting = false;
  isPaying = false;
  errorMessage = '';
  successMessage = '';

  createdReservation: Reservation | null = null;
  mmMethod: MobileMoneyMethod = 'ORANGE_MONEY';
  mmPhone = '';
  mmAmount = 0;
  pendingProviderRef = '';

  constructor(
    private readonly api: ApiService,
    private readonly route: ActivatedRoute,
  ) {}

  ngOnInit(): void {
    const preselectedDate = this.route.snapshot.queryParamMap.get('date');
    if (preselectedDate && /^\d{4}-\d{2}-\d{2}$/.test(preselectedDate)) {
      this.eventDate = preselectedDate;
    }
    const preselected = this.route.snapshot.queryParamMap.get('space');
    if (preselected) {
      this.selectedCodes = [preselected.toUpperCase()];
    }
    this.loadAvailability();
  }

  loadAvailability(): void {
    this.errorMessage = '';
    this.api.getAvailability(this.eventDate).subscribe({
      next: (data) => {
        this.spaces = data;
        this.selectedCodes = this.selectedCodes.filter((code) =>
          data.some((s) => s.code === code && s.available),
        );
      },
      error: () => {
        this.errorMessage =
          'Impossible de contacter le backend API (http://localhost:4100). Vérifiez que NestJS et MongoDB sont démarrés.';
      },
    });
  }

  isSelected(code: string): boolean {
    return this.selectedCodes.includes(code);
  }

  toggleSpace(space: SpaceAvailability): void {
    if (!space.available || this.createdReservation) return;
    if (this.isSelected(space.code)) {
      this.selectedCodes = this.selectedCodes.filter((c) => c !== space.code);
    } else {
      this.selectedCodes = [...this.selectedCodes, space.code];
    }
  }

  get spacesSubtotal(): number {
    return this.spaces
      .filter((s) => this.selectedCodes.includes(s.code))
      .reduce((sum, s) => sum + s.basePrice, 0);
  }

  get cateringTotal(): number {
    return this.cateringEnabled
      ? Math.max(0, this.cateringGuests) * Math.max(0, this.cateringPricePerGuest)
      : 0;
  }

  get totalAmount(): number {
    return this.spacesSubtotal + this.cateringTotal;
  }

  get depositRequired(): number {
    return Math.round(this.totalAmount * 0.5);
  }

  submitReservation(): void {
    this.errorMessage = '';
    this.successMessage = '';
    this.isSubmitting = true;

    this.api
      .createReservation({
        clientName: this.clientName,
        clientPhone: this.clientPhone,
        eventType: this.eventType,
        eventDate: this.eventDate,
        startTime: this.startTime,
        endTime: this.endTime,
        guestCount: Number(this.guestCount) || 0,
        spaceCodes: this.selectedCodes,
        catering: {
          enabled: this.cateringEnabled,
          guestCount: Number(this.cateringGuests) || 0,
          pricePerGuest: Number(this.cateringPricePerGuest) || 0,
        },
        notes: this.notes,
      })
      .subscribe({
        next: (reservation) => {
          this.isSubmitting = false;
          this.createdReservation = reservation;
          this.mmPhone = this.clientPhone;
          this.mmAmount = reservation.depositRequired;
        },
        error: (err) => {
          this.isSubmitting = false;
          this.errorMessage = err?.error?.message || 'Erreur lors de la création de la réservation.';
        },
      });
  }

  initiateMobileMoney(): void {
    if (!this.createdReservation) return;
    this.isPaying = true;
    this.errorMessage = '';

    this.api
      .initiateMobileMoney({
        reservationId: this.createdReservation._id,
        amount: Number(this.mmAmount),
        method: this.mmMethod,
        payerPhone: this.mmPhone,
      })
      .subscribe({
        next: (res) => {
          this.isPaying = false;
          this.pendingProviderRef = res.payment.providerReference;
        },
        error: (err) => {
          this.isPaying = false;
          this.errorMessage = err?.error?.message || 'Erreur lors de l’initiation Mobile Money.';
        },
      });
  }

  simulateWebhook(status: 'SUCCEEDED' | 'FAILED'): void {
    if (!this.pendingProviderRef) return;
    this.api.confirmSimulatorPayment(this.pendingProviderRef, status).subscribe({
      next: (res) => {
        this.pendingProviderRef = '';
        if (status === 'SUCCEEDED') {
          this.successMessage = `Paiement confirmé ! Réservation ${res.reservation.reference} mise à jour (Statut : ${res.reservation.status}).`;
          this.createdReservation = null;
          this.selectedCodes = [];
          this.loadAvailability();
        } else {
          this.errorMessage = 'Paiement refusé (simulation). Vous pouvez réessayer.';
        }
      },
      error: () => {
        this.errorMessage = 'Erreur lors de la confirmation du paiement.';
      },
    });
  }
}
