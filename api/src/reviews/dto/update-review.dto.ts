import { PartialType } from '@nestjs/mapped-types';
import { CreateReviewDto } from './create-review.dto';

/**
 * Body for PATCH /reviews/:id.
 * Both rating and comment are optional — the caller may update either or both.
 */
export class UpdateReviewDto extends PartialType(CreateReviewDto) {}
