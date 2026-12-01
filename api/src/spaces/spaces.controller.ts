import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { SpacesService } from './spaces.service';

// Browsing spaces is public; booking one requires authentication.
@Controller('spaces')
export class SpacesController {
  constructor(private readonly spacesService: SpacesService) {}

  @Get()
  findAll() {
    return this.spacesService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.spacesService.findOne(id);
  }
}
