import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Client, ClientDocument } from './schemas/client.schema';

@Injectable()
export class ClientsService {
  constructor(
    @InjectModel(Client.name) private readonly clientModel: Model<ClientDocument>,
  ) {}

  async findOrCreate(data: {
    fullName: string;
    phone: string;
    whatsapp?: string;
    email?: string;
  }): Promise<ClientDocument> {
    const normalizedPhone = data.phone.replace(/\s+/g, '');
    let client = await this.clientModel.findOne({ phone: normalizedPhone }).exec();
    if (client) {
      client.fullName = data.fullName;
      if (data.whatsapp) client.whatsapp = data.whatsapp;
      if (data.email) client.email = data.email;
      return client.save();
    }
    return this.clientModel.create({
      fullName: data.fullName,
      phone: normalizedPhone,
      whatsapp: data.whatsapp || normalizedPhone,
      email: data.email,
    });
  }

  async findAll(): Promise<ClientDocument[]> {
    return this.clientModel.find().sort({ createdAt: -1 }).exec();
  }
}
