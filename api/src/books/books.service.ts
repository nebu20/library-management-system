import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookDto } from './dto/create-book.dto';
import { UpdateBookDto } from './dto/update-book.dto';
import { QueryBooksDto } from './dto/query-books.dto';

// Hard cap so a client cannot ask for the whole table in one request.
const MAX_PAGE_SIZE = 100;
const DEFAULT_PAGE_SIZE = 10;

@Injectable()
export class BooksService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * GET /books
   * Builds the Prisma `where` clause dynamically:
   *  - genreId  → exact match
   *  - search   → case-insensitive contains on title OR author
   * Then applies pagination via skip/take and returns pagination metadata.
   */
  async findAll(query: QueryBooksDto) {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(
      Math.max(1, query.limit ?? DEFAULT_PAGE_SIZE),
      MAX_PAGE_SIZE,
    );

    const where: Prisma.BookWhereInput = {};

    // 1. Genre filter -------------------------------------------------------
    if (query.genreId !== undefined) {
      where.genreId = query.genreId;
    }

    // 2. Search (title OR author, case-insensitive) --------------------------
    if (query.search && query.search.trim() !== '') {
      where.OR = [
        {
          title: {
            contains: query.search,
            mode: 'insensitive',
          },
        },
        {
          author: {
            contains: query.search,
            mode: 'insensitive',
          },
        },
      ];
    }

    // 3. Fetch one page + the total matching count in parallel ---------------
    const [books, total] = await this.prisma.$transaction([
      this.prisma.book.findMany({
        where,
        include: { genre: { select: { id: true, name: true } } },
        orderBy: { id: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.book.count({ where }),
    ]);

    return {
      data: books,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        hasNextPage: page * limit < total,
      },
    };
  }

  async findOne(id: number) {
    const book = await this.prisma.book.findUnique({
      where: { id },
      include: { genre: { select: { id: true, name: true } } },
    });

    if (!book) {
      throw new NotFoundException(`Book with id ${id} not found.`);
    }
    return book;
  }

  async create(dto: CreateBookDto) {
    // The genre must actually exist — Prisma would otherwise throw a raw
    // P2003 foreign-key error, so we check first for a clean message.
    const genre = await this.prisma.genre.findUnique({
      where: { id: dto.genreId },
    });
    if (!genre) {
      throw new BadRequestException(
        `Genre with id ${dto.genreId} does not exist.`,
      );
    }

    return this.prisma.book
      .create({
        data: {
          title: dto.title,
          author: dto.author,
          isbn: dto.isbn,
          totalCopies: dto.totalCopies,
          genreId: dto.genreId,
          ...(dto.publishedAt && { publishedAt: new Date(dto.publishedAt) }),
        },
        include: { genre: { select: { id: true, name: true } } },
      })
      .catch((err) => {
        if (err?.code === 'P2002') {
          throw new ConflictException(
            `A book with ISBN ${dto.isbn} already exists.`,
          );
        }
        throw err;
      });
  }

  async update(id: number, dto: UpdateBookDto) {
    await this.findOne(id); // throws NotFoundException if missing

    // If a new genreId is supplied, verify it exists.
    if (dto.genreId !== undefined) {
      const genre = await this.prisma.genre.findUnique({
        where: { id: dto.genreId },
      });
      if (!genre) {
        throw new BadRequestException(
          `Genre with id ${dto.genreId} does not exist.`,
        );
      }
    }

    return this.prisma.book.update({
      where: { id },
      data: {
        ...(dto.title !== undefined && { title: dto.title }),
        ...(dto.author !== undefined && { author: dto.author }),
        ...(dto.totalCopies !== undefined && {
          totalCopies: dto.totalCopies,
        }),
        ...(dto.genreId !== undefined && { genreId: dto.genreId }),
        ...(dto.publishedAt !== undefined && {
          publishedAt: new Date(dto.publishedAt),
        }),
      },
      include: { genre: { select: { id: true, name: true } } },
    });
  }

  async remove(id: number) {
    await this.findOne(id); // throws NotFoundException if missing

    // A book that still has reviews attached cannot be cleanly deleted
    // without losing review history — report the conflict explicitly.
    const reviewCount = await this.prisma.review.count({
      where: { bookId: id },
    });

    if (reviewCount > 0) {
      throw new BadRequestException(
        `Cannot delete book ${id}: ${reviewCount} review(s) still reference it.`,
      );
    }

    await this.prisma.book.delete({ where: { id } });
    return { deleted: true, id };
  }
}
