export interface SpaceAvailability {
  id: string;
  code: string;
  name: string;
  description: string;
  basePrice: number;
  capacity: number;
  pricingMode: 'DAY' | 'SLOT';
  includedEquipments: string[];
  available: boolean;
}

export interface EquipmentCheckItem {
  key: string;
  label: string;
  applicable: boolean;
  checked: boolean;
}

export interface Reservation {
  _id: string;
  reference: string;
  clientName: string;
  clientPhone: string;
  eventType: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  guestCount: number;
  spaceCodes: string[];
  spacesSubtotal: number;
  catering: {
    enabled: boolean;
    guestCount: number;
    pricePerGuest: number;
    total: number;
  };
  equipmentChecklist: EquipmentCheckItem[];
  totalAmount: number;
  depositRequired: number;
  amountPaid: number;
  balanceDue: number;
  depositReceivedAt?: string;
  status: 'PENDING_PAYMENT' | 'DEPOSIT_PAID' | 'FULLY_PAID' | 'COMPLETED' | 'CANCELLED';
  notes: string;
  createdAt: string;
}

export type MobileMoneyMethod = 'ORANGE_MONEY' | 'MOOV_MONEY' | 'WAVE';
export type PaymentMethod = MobileMoneyMethod | 'CASH' | 'BANK_TRANSFER' | 'CHECK';

export interface GalleryItem {
  id: string;
  url: string;
  caption: string;
}

export interface SiteContent {
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroVideoUrl: string;
  spaceImages: Record<string, string>;
  gallery: GalleryItem[];
}
