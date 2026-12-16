import { type CanActivate, type ExecutionContext, ForbiddenException, Injectable, SetMetadata, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { AuthService } from './auth.service';

export const publicRoute = Reflector.createDecorator<boolean>();
export const Public = () => SetMetadata(publicRoute.KEY, true);

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext) {
    const http = context.switchToHttp();
    const request = http.getRequest<IncomingMessage>();
    http.getResponse<ServerResponse>().setHeader('Cache-Control', 'no-store');
    const site = request.headers['sec-fetch-site'];
    if (request.method === 'POST' && (site === 'cross-site' || site === 'same-site')) {
      throw new ForbiddenException('أرسل الطلب من صفحة دفتر الأعلاف.');
    }
    if (this.reflector.get(publicRoute, context.getHandler())) return true;
    if (await this.auth.session(request.headers.cookie)) return true;
    throw new UnauthorizedException('سجّل الدخول للمتابعة.');
  }
}
