import { IsString, IsNotEmpty, MaxLength } from 'class-validator';

export class CreateGenreDto {
  @IsString()
  @IsNotEmpty({ message: 'Genre name is required.' })
  @MaxLength(100, { message: 'Genre name must be 100 characters or fewer.' })
  name: string;
}
