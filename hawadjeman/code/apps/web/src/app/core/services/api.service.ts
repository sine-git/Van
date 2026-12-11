import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  MobileMoneyMethod,
  PaymentMethod,
  Reservation,
  SiteContent,
  SpaceAvailability,
} from '../models/booking.models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly hostUrl = `http://${window.location.hostname}:4100`;
  private readonly baseUrl = `${this.hostUrl}/api/v1`;

  constructor(private readonly http: HttpClient) {}

  resolveMediaUrl(url?: string): string {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    if (url.startsWith('/uploads/')) return `${this.hostUrl}${url}`;
    return url;
  }

  getSiteContent(): Observable<SiteContent> {
    return this.http.get<SiteContent>(`${this.baseUrl}/site-content`);
  }

  updateSiteContent(payload: Partial<SiteContent>): Observable<SiteContent> {
    return this.http.patch<SiteContent>(`${this.baseUrl}/site-content`, payload);
  }

  uploadMedia(file: File): Observable<{ url: string; filename: string; mimetype: string }> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<{ url: string; filename: string; mimetype: string }>(
      `${this.baseUrl}/site-content/upload`,
      formData,
    );
  }

  addGalleryItem(url: string, caption: string): Observable<SiteContent> {
    return this.http.post<SiteContent>(`${this.baseUrl}/site-content/gallery`, { url, caption });
  }

  removeGalleryItem(id: string): Observable<SiteContent> {
    return this.http.delete<SiteContent>(`${this.baseUrl}/site-content/gallery/${id}`);
  }

  getAvailability(date: string): Observable<SpaceAvailability[]> {
    const params = new HttpParams().set('date', date);
    return this.http.get<SpaceAvailability[]>(`${this.baseUrl}/reservations/availability`, { params });
  }

  createReservation(payload: any): Observable<Reservation> {
    return this.http.post<Reservation>(`${this.baseUrl}/reservations`, payload);
  }

  getReservations(filters?: { date?: string; status?: string }): Observable<Reservation[]> {
    let params = new HttpParams();
    if (filters?.date) params = params.set('date', filters.date);
    if (filters?.status) params = params.set('status', filters.status);
    return this.http.get<Reservation[]>(`${this.baseUrl}/reservations`, { params });
  }

  updateChecklist(
    reservationId: string,
    items: { key: string; checked: boolean }[],
  ): Observable<Reservation> {
    return this.http.patch<Reservation>(`${this.baseUrl}/reservations/${reservationId}/checklist`, {
      items,
    });
  }

  cancelReservation(reservationId: string): Observable<Reservation> {
    return this.http.patch<Reservation>(`${this.baseUrl}/reservations/${reservationId}/cancel`, {});
  }

  initiateMobileMoney(payload: {
    reservationId: string;
    amount: number;
    method: MobileMoneyMethod;
    payerPhone: string;
  }): Observable<any> {
    return this.http.post(`${this.baseUrl}/payments/mobile-money/initiate`, payload);
  }

  confirmSimulatorPayment(providerReference: string, status: 'SUCCEEDED' | 'FAILED'): Observable<any> {
    return this.http.post(`${this.baseUrl}/payments/webhook/simulator`, {
      providerReference,
      status,
    });
  }

  recordManualPayment(payload: {
    reservationId: string;
    amount: number;
    method: PaymentMethod;
    notes?: string;
  }): Observable<any> {
    return this.http.post(`${this.baseUrl}/payments/manual`, payload);
  }
}
