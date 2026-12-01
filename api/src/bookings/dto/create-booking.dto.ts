import {
  IsInt,
  IsDateString,
  Min,
} from 'class-validator';

export class CreateBookingDto {
  @IsInt()
  @Min(1, { message: 'spaceId must be a valid space id.' })
  spaceId: number;

  @IsDateString({}, { message: 'startAt must be a valid ISO date-time.' })
  startAt: string;

  @IsDateString({}, { message: 'endAt must be a valid ISO date-time.' })
  endAt: string;
}
