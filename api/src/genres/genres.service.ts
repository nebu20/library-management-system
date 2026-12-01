import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGenreDto } from './dto/create-genre.dto';
import { UpdateGenreDto } from './dto/update-genre.dto';

@Injectable()
export class GenresService {
  constructor(private readonly prisma: PrismaService) {}

  create(dto: CreateGenreDto) {
    return this.prisma.genre
      .create({ data: { name: dto.name } })
      .catch((err) => {
        if (err?.code === 'P2002') {
          throw new ConflictException(
            `Genre "${dto.name}" already exists.`,
          );
        }
        throw err;
      });
  }

  findAll() {
    return this.prisma.genre.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { books: true } } },
    });
  }

  async findOne(id: number) {
    const genre = await this.prisma.genre.findUnique({
      where: { id },
      include: { books: true, _count: { select: { books: true } } },
    });

    if (!genre) {
      throw new NotFoundException(`Genre with id ${id} not found.`);
    }
    return genre;
  }

  async update(id: number, dto: UpdateGenreDto) {
    await this.findOne(id); // throws NotFoundException if missing

    return this.prisma.genre
      .update({
        where: { id },
        data: { ...(dto.name && { name: dto.name }) },
      })
      .catch((err) => {
        if (err?.code === 'P2002') {
          throw new ConflictException(
            `Genre "${dto.name}" already exists.`,
          );
        }
        throw err;
      });
  }

  async remove(id: number) {
    await this.findOne(id); // throws NotFoundException if missing

    // Prevent deleting a genre that still has books attached to it.
    const bookCount = await this.prisma.book.count({
      where: { genreId: id },
    });

    if (bookCount > 0) {
      throw new BadRequestException(
        `Cannot delete genre ${id}: ${bookCount} book(s) still reference it. ` +
          'Move or delete those books first.',
      );
    }

    await this.prisma.genre.delete({ where: { id } });
    return { deleted: true, id };
  }
}
