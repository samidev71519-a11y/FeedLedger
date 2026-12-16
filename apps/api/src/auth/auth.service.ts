import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import { hashPassword, verifyPassword } from './auth-password';
import { sessionSeconds, tokenHash } from './auth-session';

type Credentials = { username: string; password: string };
const invalidLogin = 'اسم المستخدم أو كلمة المرور غير صحيحة.';
const lockedLogin = 'تعذّر تسجيل الدخول الآن. حاول مرة أخرى بعد ١٥ دقيقة.';

@Injectable()
export class AuthService {
  constructor(private readonly db: PrismaService) {}

  async setupRequired() {
    return !(await this.db.user.findFirst({ select: { id: true } }));
  }

  async createUser({ username, password }: Credentials, firstUser = false) {
    const data = { username, passwordHash: await hashPassword(password) };
    const select = { id: true, username: true };
    try {
      if (!firstUser) return await this.db.user.create({ data, select });
      return await this.db.$transaction(async tx => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(61462104)`;
        if (await tx.user.findFirst({ select: { id: true } })) throw new ConflictException('تم إنشاء الحساب الأول بالفعل.');
        return tx.user.create({ data, select });
      });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') throw new ConflictException('اسم المستخدم موجود بالفعل.');
      throw error;
    }
  }

  async login({ username, password }: Credentials) {
    const user = await this.db.user.findUnique({ where: { username } });
    if (user?.lockedUntil && user.lockedUntil > new Date()) throw new UnauthorizedException(lockedLogin);
    const valid = await verifyPassword(password, user?.passwordHash);

    if (!user || !valid) {
      if (user) {
        await this.db.$executeRaw`
          UPDATE "User" SET
            "failedLogins" = CASE WHEN "lockedUntil" <= CURRENT_TIMESTAMP THEN 1 ELSE "failedLogins" + 1 END,
            "lockedUntil" = CASE WHEN "lockedUntil" <= CURRENT_TIMESTAMP THEN NULL
                                 WHEN "failedLogins" >= 4 THEN CURRENT_TIMESTAMP + INTERVAL '15 minutes' END
          WHERE "id" = ${user.id}::uuid AND ("lockedUntil" IS NULL OR "lockedUntil" <= CURRENT_TIMESTAMP)
        `;
      }
      throw new UnauthorizedException(invalidLogin);
    }

    const token = randomBytes(32).toString('hex');
    const now = new Date();
    await this.db.$transaction(async tx => {
      const unlocked = await tx.user.updateMany({
        where: { id: user.id, OR: [{ lockedUntil: null }, { lockedUntil: { lte: now } }] },
        data: { failedLogins: 0, lockedUntil: null },
      });
      if (!unlocked.count) throw new UnauthorizedException(lockedLogin);
      await tx.session.deleteMany({ where: { userId: user.id, expiresAt: { lte: now } } });
      await tx.session.create({ data: {
        tokenHash: createHash('sha256').update(token).digest('hex'),
        userId: user.id,
        expiresAt: new Date(now.getTime() + sessionSeconds * 1_000),
      } });
    });
    return token;
  }

  async session(cookie?: string) {
    const hash = tokenHash(cookie);
    if (!hash) return null;
    const session = await this.db.session.findUnique({
      where: { tokenHash: hash, expiresAt: { gt: new Date() } },
      select: { user: { select: { id: true, username: true } } },
    });
    return session?.user ?? null;
  }

  async logout(cookie?: string) {
    const hash = tokenHash(cookie);
    if (hash) await this.db.session.deleteMany({ where: { tokenHash: hash } });
  }
}
