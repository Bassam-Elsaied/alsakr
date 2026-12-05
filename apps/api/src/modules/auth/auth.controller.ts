import { Body, Controller, Get, Post, Req, Res } from '@nestjs/common';
import { forgotPasswordSchema, loginSchema, mfaCodeSchema, resetPasswordSchema } from '@alsakr/contracts';
import type { Request, Response } from 'express';
import { ZodPipe } from '../../common/http.js';
import { CurrentUser, Staff, type StaffContext } from '../../common/staff.js';
import { AuthService } from './auth.service.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  login(
    @Body(new ZodPipe(loginSchema)) body: { email: string; password: string; totp?: string },
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.auth.login(body, request.ip ?? '', response);
  }

  @Post('logout')
  @Staff()
  logout(@CurrentUser() user: StaffContext, @Res({ passthrough: true }) response: Response) {
    return this.auth.logout(user.sessionId, response);
  }

  @Get('me')
  @Staff()
  me(@CurrentUser() user: StaffContext) {
    return this.auth.profile(user.id);
  }

  @Post('password/forgot')
  forgot(@Body(new ZodPipe(forgotPasswordSchema)) body: { email: string }, @Req() request: Request) {
    return this.auth.forgot(body.email, request.ip ?? '');
  }

  @Post('password/reset')
  reset(@Body(new ZodPipe(resetPasswordSchema)) body: { token: string; password: string }) {
    return this.auth.reset(body.token, body.password);
  }

  @Post('mfa/setup')
  @Staff()
  setup(@CurrentUser() user: StaffContext) {
    return this.auth.beginMfa(user.id, user.email);
  }

  @Post('mfa/confirm')
  @Staff()
  confirm(@CurrentUser() user: StaffContext, @Body(new ZodPipe(mfaCodeSchema)) body: { code: string }) {
    return this.auth.confirmMfa(user.id, body.code, user.sessionId);
  }
}
