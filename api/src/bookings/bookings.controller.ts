import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedUser } from '../auth/jwt.strategy';
import { BookingsService } from './bookings.service';
import { CreateBookingDto } from './dto/create-booking.dto';

@Controller('bookings')
@UseGuards(JwtAuthGuard)
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  /** POST /bookings — authenticated users only. */
  @Post()
  create(@Req() req: Request, @Body() dto: CreateBookingDto) {
    const user = req.user as AuthenticatedUser;
    return this.bookingsService.create(user, dto);
  }

  /** GET /bookings/mine — the caller's own bookings. */
  @Get('mine')
  findMine(@Req() req: Request) {
    const user = req.user as AuthenticatedUser;
    return this.bookingsService.findMine(user.id);
  }

  /** PATCH /bookings/:id/cancel — patron cancels their own booking. */
  @Patch(':id/cancel')
  cancel(@Req() req: Request, @Param('id', ParseIntPipe) id: number) {
    const user = req.user as AuthenticatedUser;
    return this.bookingsService.cancel(id, user.id);
  }

  /**
   * GET /bookings — all bookings, librarian only.
   * Must be declared AFTER /mine so the router does not mistake
   * "mine" for a numeric id.
   */
  @Get()
  @UseGuards(RolesGuard)
  @Roles(Role.LIBRARIAN)
  findAll() {
    return this.bookingsService.findAll();
  }
}
