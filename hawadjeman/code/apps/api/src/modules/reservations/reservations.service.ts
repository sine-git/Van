import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  EquipmentCheckItem,
  Reservation,
  ReservationDocument,
  ReservationStatus,
} from './schemas/reservation.schema';
import {
  BlockAllocation,
  BlockAllocationDocument,
} from './schemas/block-allocation.schema';
import { CreateReservationDto, UpdateChecklistDto } from './dto/create-reservation.dto';
import { SpacesService } from '../spaces/spaces.service';
import { ClientsService } from '../clients/clients.service';

@Injectable()
export class ReservationsService {
  constructor(
    @InjectModel(Reservation.name)
    private readonly reservationModel: Model<ReservationDocument>,
    @InjectModel(BlockAllocation.name)
    private readonly allocationModel: Model<BlockAllocationDocument>,
    private readonly spacesService: SpacesService,
    private readonly clientsService: ClientsService,
    private readonly configService: ConfigService,
  ) {}

  async getAvailability(date: string) {
    const spaces = await this.spacesService.findAll();
    const now = new Date();

    const activeAllocations = await this.allocationModel
      .find({
        date,
        $or: [
          { status: 'CONFIRMED' },
          { status: 'LOCKED', expiresAt: { $gt: now } },
        ],
      })
      .exec();

    const allocatedCodes = new Set(activeAllocations.map((a) => a.spaceCode));

    return spaces.map((space) => {
      const blockedBySelf = allocatedCodes.has(space.code);
      const blockedByConflict = space.incompatibleCodes.some((code) =>
        allocatedCodes.has(code),
      );
      return {
        id: space._id,
        code: space.code,
        name: space.name,
        description: space.description,
        basePrice: space.basePrice,
        capacity: space.capacity,
        pricingMode: space.pricingMode,
        includedEquipments: space.includedEquipments,
        available: !blockedBySelf && !blockedByConflict,
      };
    });
  }

  async create(dto: CreateReservationDto): Promise<ReservationDocument> {
    const spaces = await this.spacesService.findByCodes(dto.spaceCodes);
    if (spaces.length !== dto.spaceCodes.length) {
      throw new BadRequestException('Un ou plusieurs blocs sélectionnés sont invalides.');
    }

    // Nettoyage des verrous expirés avant vérification
    await this.allocationModel.deleteMany({
      date: dto.eventDate,
      status: 'LOCKED',
      expiresAt: { $lte: new Date() },
    });

    const client = await this.clientsService.findOrCreate({
      fullName: dto.clientName,
      phone: dto.clientPhone,
      whatsapp: dto.clientWhatsapp,
      email: dto.clientEmail,
    });

    const spacesSubtotal = spaces.reduce((sum, s) => sum + s.basePrice, 0);
    const cateringEnabled = Boolean(dto.catering?.enabled);
    const cateringGuests = cateringEnabled ? dto.catering?.guestCount || 0 : 0;
    const cateringPrice = cateringEnabled ? dto.catering?.pricePerGuest || 0 : 0;
    const cateringTotal = cateringEnabled ? cateringGuests * cateringPrice : 0;

    const totalAmount = spacesSubtotal + cateringTotal;
    const depositPct = Number(this.configService.get('DEPOSIT_PERCENTAGE', 50));
    const depositRequired = Math.round((totalAmount * depositPct) / 100);

    const hasSalle = spaces.some((s) => s.code === 'SALLE');
    const equipmentChecklist: EquipmentCheckItem[] = [
      { key: 'tables_chairs', label: 'Tables & chaises', applicable: true, checked: false },
      { key: 'standard_decor', label: 'Décoration standard', applicable: true, checked: false },
      {
        key: 'dj_sono',
        label: 'DJ & Sono (Salle uniquement)',
        applicable: hasSalle,
        checked: false,
      },
    ];

    const reference = this.generateReference();
    const reservation = new this.reservationModel({
      reference,
      clientId: client._id,
      clientName: client.fullName,
      clientPhone: client.phone,
      eventType: dto.eventType,
      eventDate: dto.eventDate,
      startTime: dto.startTime || '09:00',
      endTime: dto.endTime || '23:00',
      guestCount: dto.guestCount || 0,
      spaceIds: spaces.map((s) => s._id),
      spaceCodes: spaces.map((s) => s.code),
      spacesSubtotal,
      catering: {
        enabled: cateringEnabled,
        guestCount: cateringGuests,
        pricePerGuest: cateringPrice,
        total: cateringTotal,
      },
      equipmentChecklist,
      totalAmount,
      depositRequired,
      amountPaid: 0,
      balanceDue: totalAmount,
      status: ReservationStatus.PENDING_PAYMENT,
      notes: dto.notes || '',
    });

    const lockMinutes = Number(this.configService.get('LOCK_TTL_MINUTES', 15));
    const expiresAt = new Date(Date.now() + lockMinutes * 60 * 1000);

    try {
      await this.allocationModel.insertMany(
        spaces.map((space) => ({
          spaceId: space._id,
          spaceCode: space.code,
          reservationId: reservation._id,
          date: dto.eventDate,
          slotKey: 'FULL_DAY',
          status: 'LOCKED',
          expiresAt,
        })),
        { ordered: true },
      );
    } catch (err: any) {
      await this.allocationModel.deleteMany({ reservationId: reservation._id });
      if (err?.code === 11000) {
        throw new ConflictException(
          'Un des blocs sélectionnés est déjà réservé ou en cours de paiement pour cette date.',
        );
      }
      throw err;
    }

    return reservation.save();
  }

  async findAll(filters?: { date?: string; status?: string }) {
    const query: Record<string, any> = {};
    if (filters?.date) query.eventDate = filters.date;
    if (filters?.status) query.status = filters.status;
    return this.reservationModel.find(query).sort({ eventDate: 1, createdAt: -1 }).exec();
  }

  async findById(id: string): Promise<ReservationDocument> {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('Réservation introuvable');
    }
    const res = await this.reservationModel.findById(id).exec();
    if (!res) throw new NotFoundException('Réservation introuvable');
    return res;
  }

  async updateChecklist(id: string, dto: UpdateChecklistDto) {
    const reservation = await this.findById(id);
    const map = new Map(dto.items.map((i) => [i.key, i.checked]));
    reservation.equipmentChecklist = reservation.equipmentChecklist.map((item) => ({
      ...item,
      checked: map.has(item.key) ? Boolean(map.get(item.key)) : item.checked,
    }));
    return reservation.save();
  }

  async cancel(id: string) {
    const reservation = await this.findById(id);
    reservation.status = ReservationStatus.CANCELLED;
    await this.allocationModel.deleteMany({ reservationId: reservation._id });
    return reservation.save();
  }

  async applyPaymentAmount(reservationId: string, paidAmount: number) {
    const reservation = await this.findById(reservationId);
    reservation.amountPaid += paidAmount;
    reservation.balanceDue = Math.max(0, reservation.totalAmount - reservation.amountPaid);

    if (reservation.balanceDue === 0) {
      reservation.status = ReservationStatus.FULLY_PAID;
      if (!reservation.depositReceivedAt) {
        reservation.depositReceivedAt = new Date();
      }
      await this.confirmAllocations(reservation._id);
    } else if (reservation.amountPaid >= reservation.depositRequired) {
      reservation.status = ReservationStatus.DEPOSIT_PAID;
      if (!reservation.depositReceivedAt) {
        reservation.depositReceivedAt = new Date();
      }
      await this.confirmAllocations(reservation._id);
    }

    return reservation.save();
  }

  private async confirmAllocations(reservationId: Types.ObjectId) {
    await this.allocationModel.updateMany(
      { reservationId },
      { $set: { status: 'CONFIRMED', expiresAt: null } },
    );
  }

  private generateReference(): string {
    const year = new Date().getFullYear();
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `HDP-${year}-${rand}`;
  }
}
