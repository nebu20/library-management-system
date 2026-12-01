import {
  Injectable,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { JwtPayload } from './jwt.strategy';

/**
 * Shape of a user record safe to return to clients.
 * Never includes the password hash.
 */
export type SafeUser = {
  id: number;
  email: string;
  name: string;
  role: Role;
  createdAt: Date;
};

export function toSafeUser(user: {
  id: number;
  email: string;
  name: string;
  role: Role;
  password: string;
  createdAt: Date;
}): SafeUser {
  const { password: _password, ...safe } = user;
  return safe;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  /**
   * POST /auth/register
   * Creates a new PATRON account with a bcrypt-hashed password.
   * The role is forced to PATRON — a client can never register itself
   * as LIBRARIAN, no matter what it sends.
   */
  async register(dto: RegisterDto): Promise<SafeUser> {
    // Reject duplicate emails with a clear message before hitting the DB
    // unique constraint.
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException(
        `An account with email ${dto.email} already exists.`,
      );
    }

    // Hash with bcrypt, cost factor 10 (standard for interactive logins).
    const passwordHash = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.user.create({
      data: {
        name: dto.name,
        email: dto.email,
        password: passwordHash,
        // Hard-coded: new registrations are always PATRONs.
        role: Role.PATRON,
      },
    });

    return toSafeUser(user);
  }

  /**
   * POST /auth/login
   * Verifies credentials against the stored bcrypt hash and returns
   * a signed JWT plus safe user information.
   */
  async login(
    dto: LoginDto,
  ): Promise<{ accessToken: string; user: SafeUser }> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    // Same error for "no such user" and "wrong password" so we do not
    // leak which emails are registered.
    if (!user) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const passwordMatches = await bcrypt.compare(
      dto.password,
      user.password,
    );

    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = await this.jwtService.signAsync(payload);

    return { accessToken, user: toSafeUser(user) };
  }

  /**
   * Helper for /users/profile — fetches the full record behind the
   * authenticated user id from the JWT.
   */
  async findUserById(id: number): Promise<SafeUser | null> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    return user ? toSafeUser(user) : null;
  }
}
