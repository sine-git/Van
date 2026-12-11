import { Injectable, OnModuleInit, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Space, SpaceDocument } from './schemas/space.schema';

const DEFAULT_SPACES: Partial<Space>[] = [
  {
    code: 'SALLE',
    name: 'Salle Prestige',
    description:
      'Grande salle climatisée pour mariages, galas, baptêmes et conférences. Équipée avec DJ & Sono.',
    basePrice: 1500000,
    capacity: 500,
    pricingMode: 'DAY',
    incompatibleCodes: [],
    includedEquipments: ['Tables & chaises', 'Décoration standard', 'DJ & Sono'],
    isActive: true,
  },
  {
    code: 'JARDIN',
    name: 'Jardin Prestige',
    description:
      'Espace plein air aménagé pour réceptions, cocktails et cérémonies en extérieur.',
    basePrice: 750000,
    capacity: 300,
    pricingMode: 'DAY',
    incompatibleCodes: [],
    includedEquipments: ['Tables & chaises', 'Décoration standard'],
    isActive: true,
  },
  {
    code: 'SHOOTING',
    name: 'Prestation Shooting',
    description:
      'Accès au complexe pour séances photos et tournages vidéo sur créneau dédié.',
    basePrice: 100000,
    capacity: 20,
    pricingMode: 'SLOT',
    incompatibleCodes: [],
    includedEquipments: [],
    isActive: true,
  },
];

@Injectable()
export class SpacesService implements OnModuleInit {
  constructor(
    @InjectModel(Space.name) private readonly spaceModel: Model<SpaceDocument>,
  ) {}

  async onModuleInit() {
    const count = await this.spaceModel.countDocuments();
    if (count === 0) {
      await this.spaceModel.insertMany(DEFAULT_SPACES);
    }
  }

  async findAll(includeInactive = false): Promise<SpaceDocument[]> {
    const filter = includeInactive ? {} : { isActive: true };
    return this.spaceModel.find(filter).sort({ basePrice: -1 }).exec();
  }

  async findByIds(ids: string[]): Promise<SpaceDocument[]> {
    return this.spaceModel.find({ _id: { $in: ids }, isActive: true }).exec();
  }

  async findByCodes(codes: string[]): Promise<SpaceDocument[]> {
    return this.spaceModel
      .find({ code: { $in: codes.map((c) => c.toUpperCase()) }, isActive: true })
      .exec();
  }

  async updateSpace(id: string, payload: Partial<Space>): Promise<SpaceDocument> {
    const updated = await this.spaceModel
      .findByIdAndUpdate(id, { $set: payload }, { new: true })
      .exec();
    if (!updated) {
      throw new NotFoundException('Espace introuvable');
    }
    return updated;
  }
}
