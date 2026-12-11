import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { SpacesService } from './spaces.service';
import { Space } from './schemas/space.schema';

@Controller('spaces')
export class SpacesController {
  constructor(private readonly spacesService: SpacesService) {}

  @Get()
  findAll(@Query('all') all?: string) {
    return this.spacesService.findAll(all === 'true');
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: Partial<Space>) {
    return this.spacesService.updateSpace(id, body);
  }
}
