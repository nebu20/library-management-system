import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthenticatedUser } from '../auth/jwt.strategy';
import { ReviewsService } from './reviews.service';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewDto } from './dto/update-review.dto';

@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  /**
   * POST /reviews/:bookId
   * Authenticated patrons or librarians submit a review.
   * bookId comes from the URL — not from the body.
   * userId is extracted from the verified JWT — not from the body.
   */
  @Post(':bookId')
  @UseGuards(JwtAuthGuard)
  create(
    @Req() req: Request,
    @Param('bookId', ParseIntPipe) bookId: number,
    @Body() dto: CreateReviewDto,
  ) {
    const user = req.user as AuthenticatedUser;
    return this.reviewsService.create(user, bookId, dto);
  }

  /**
   * GET /reviews/book/:bookId
   * Public — no authentication required.
   * Returns all reviews for a book plus an average rating.
   */
  @Get('book/:bookId')
  findByBook(@Param('bookId', ParseIntPipe) bookId: number) {
    return this.reviewsService.findByBook(bookId);
  }

  /**
   * PATCH /reviews/:id
   * Authenticated. Owner may update their own review.
   */
  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  update(
    @Req() req: Request,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateReviewDto,
  ) {
    const user = req.user as AuthenticatedUser;
    return this.reviewsService.update(user, id, dto);
  }

  /**
   * DELETE /reviews/:id
   * Authenticated. Owner or LIBRARIAN may delete.
   */
  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  remove(
    @Req() req: Request,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const user = req.user as AuthenticatedUser;
    return this.reviewsService.remove(user, id);
  }
}
