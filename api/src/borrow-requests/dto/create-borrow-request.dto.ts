import { IsArray, IsInt, ArrayMinSize, ArrayNotEmpty } from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Payload for POST /borrow-requests.
 *
 * The client sends the list of book IDs from its localStorage reading list.
 * The user identity is taken from the verified JWT, never from this body.
 */
export class CreateBorrowRequestDto {
  @IsArray({ message: 'bookIds must be an array of integers.' })
  @ArrayNotEmpty({ message: 'bookIds must not be empty.' })
  @ArrayMinSize(1, { message: 'At least one book ID is required.' })
  @IsInt({ each: true, message: 'Each bookId must be an integer.' })
  @Type(() => Number)
  bookIds: number[];
}
