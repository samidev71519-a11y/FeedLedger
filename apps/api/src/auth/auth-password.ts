import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const deriveKey = promisify(scrypt);
const keyLength = 64;

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  const key = await deriveKey(password, salt, keyLength) as Buffer;
  return salt + ':' + key.toString('hex');
}

export async function verifyPassword(password: string, stored?: string) {
  // Unknown usernames still perform the same password derivation.
  const [salt, hash] = stored?.split(':') ?? ['0'.repeat(32), '0'.repeat(keyLength * 2)];
  const key = await deriveKey(password, salt, keyLength) as Buffer;
  return timingSafeEqual(key, Buffer.from(hash, 'hex')) && stored !== undefined;
}
