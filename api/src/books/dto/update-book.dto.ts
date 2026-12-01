import { PartialType, OmitType } from '@nestjs/mapped-types';
import { CreateBookDto } from './create-book.dto';

/**
 * All create fields are optional on update, except ISBN which identifies the
 * existing record and therefore cannot be changed here.
 */
export class UpdateBookDto extends PartialType(
  OmitType(CreateBookDto, ['isbn'] as const),
) {}
