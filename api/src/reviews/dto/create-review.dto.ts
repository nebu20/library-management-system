import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Body for POST /reviews.
 *
 * bookId comes from the URL parameter, userId from the JWT —
 * neither is accepted from the request body.
 */
export class CreateReviewDto {
  @IsInt({ message: 'rating must be an integer.' })
  @Min(1, { message: 'rating must be at least 1 star.' })
  @Max(5, { message: 'rating must be at most 5 stars.' })
  rating: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000, { message: 'comment must be 1000 characters or fewer.' })
  comment?: string;
}
