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
import { BorrowRequestsService } from './borrow-requests.service';
import { CreateBorrowRequestDto } from './dto/create-borrow-request.dto';
import { UpdateBorrowStatusDto } from './dto/update-borrow-status.dto';

@Controller('borrow-requests')
@UseGuards(JwtAuthGuard)
export class BorrowRequestsController {
  constructor(
    private readonly borrowRequestsService: BorrowRequestsService,
  ) {}

  // ── Patron routes ─────────────────────────────────────────────────────────

  /**
   * POST /borrow-requests
   * Submit a borrow request for one or more books from the patron's reading list.
   * User ID is sourced from the verified JWT — never trusted from the body.
   */
  @Post()
  create(@Req() req: Request, @Body() dto: CreateBorrowRequestDto) {
    const user = req.user as AuthenticatedUser;
    return this.borrowRequestsService.create(user, dto);
  }

  /**
   * GET /borrow-requests/mine
   * Patron sees only their own requests.
   */
  @Get('mine')
  findMine(@Req() req: Request) {
    const user = req.user as AuthenticatedUser;
    return this.borrowRequestsService.findMine(user.id);
  }

  // ── Librarian-only routes ─────────────────────────────────────────────────

  /**
   * GET /borrow-requests
   * Full list of all requests — LIBRARIAN only.
   */
  @Get()
  @UseGuards(RolesGuard)
  @Roles(Role.LIBRARIAN)
  findAll() {
    return this.borrowRequestsService.findAll();
  }

  /**
   * GET /borrow-requests/:id
   * Individual request — LIBRARIAN only.
   */
  @Get(':id')
  @UseGuards(RolesGuard)
  @Roles(Role.LIBRARIAN)
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.borrowRequestsService.findOne(id);
  }

  /**
   * PATCH /borrow-requests/:id/status
   * Advance the status of a borrow request — LIBRARIAN only.
   */
  @Patch(':id/status')
  @UseGuards(RolesGuard)
  @Roles(Role.LIBRARIAN)
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateBorrowStatusDto,
  ) {
    return this.borrowRequestsService.updateStatus(id, dto);
  }
}
