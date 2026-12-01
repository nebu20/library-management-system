import {
  IsString,
  IsNotEmpty,
  IsInt,
  Min,
  IsOptional,
  IsDateString,
} from 'class-validator';

export class CreateBookDto {
  @IsString()
  @IsNotEmpty({ message: 'Title is required.' })
  title: string;

  @IsString()
  @IsNotEmpty({ message: 'Author is required.' })
  author: string;

  @IsString()
  @IsNotEmpty({ message: 'ISBN is required.' })
  isbn: string;

  @IsInt({ message: 'totalCopies must be an integer.' })
  @Min(0, { message: 'totalCopies cannot be negative.' })
  totalCopies: number;

  @IsInt({ message: 'genreId must be an integer.' })
  @IsNotEmpty({ message: 'genreId is required.' })
  genreId: number;

  // Optional fields below ---------------------------------------------------

  @IsOptional()
  @IsDateString()
  publishedAt?: string;
}
