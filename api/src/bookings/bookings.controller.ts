import {
  Body,
  Controller,
  Get,
  Post,
  UseGuards,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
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
}
