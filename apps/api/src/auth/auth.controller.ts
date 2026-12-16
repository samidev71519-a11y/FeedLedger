import { Body, Controller, Get, Header, Headers, HttpCode, Post, Res } from '@nestjs/common';
import type { ServerResponse } from 'node:http';
import { z } from 'zod';
import { parse } from '../ledger/ledger-input';
import { AuthService } from './auth.service';
import { sessionCookie, sessionSeconds } from './auth-session';
import { Public } from './session.guard';

const username = z.string().trim().min(1, 'أدخل اسم المستخدم.').max(80, 'اسم المستخدم طويل جدًا.');
const password = z.string().min(1, 'أدخل كلمة المرور.').max(128, 'كلمة المرور طويلة جدًا.');
const loginInput = z.strictObject({ username, password });
const userInput = loginInput.extend({ password: password.min(8, 'اكتب كلمة مرور من ٨ أحرف على الأقل.') });

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Get('setup')
  @Header('Cache-Control', 'no-store')
  async setupStatus() {
    return { required: await this.auth.setupRequired() };
  }

  @Public()
  @Post('setup')
  createFirstUser(@Body() body: unknown) {
    return this.auth.createUser(parse(userInput, body), true);
  }

  @Post('users')
  createUser(@Body() body: unknown) {
    return this.auth.createUser(parse(userInput, body));
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async login(@Body() body: unknown, @Res({ passthrough: true }) response: ServerResponse) {
    const token = await this.auth.login(parse(loginInput, body));
    response.setHeader('Set-Cookie', sessionCookie(token, sessionSeconds));
    return { signedIn: true };
  }

  @Get('session')
  @Header('Cache-Control', 'no-store')
  async session(@Headers('cookie') cookie?: string) {
    return this.auth.session(cookie);
  }

  @Public()
  @Post('logout')
  @HttpCode(200)
  async logout(@Res({ passthrough: true }) response: ServerResponse, @Headers('cookie') cookie?: string) {
    await this.auth.logout(cookie);
    response.setHeader('Set-Cookie', sessionCookie('', 0));
    return { signedIn: false };
  }
}
