import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  type PipeTransform,
} from '@nestjs/common';
import { validationMessage, type Locale } from '@alsakr/contracts';
import type { Request, Response } from 'express';
import type { ZodType } from 'zod';

export type FieldError = { field: string; code: string; message: string };

export function requestLocale(request: Request): Locale {
  const header = request.header('x-locale');
  return header === 'en' ? 'en' : 'ar';
}

export function errorBody(
  request: Request,
  code: string,
  message: string,
  fieldErrors?: FieldError[],
) {
  return {
    code,
    message,
    fieldErrors,
    requestId: request.requestId ?? '',
  };
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();
    const locale = requestLocale(request);

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const payload = exception.getResponse();
      if (typeof payload === 'object' && payload && 'code' in payload) {
        const body = payload as { code: string; message?: string; fieldErrors?: FieldError[] };
        response.status(status).json(
          errorBody(
            request,
            body.code,
            body.message ?? validationMessage(locale, body.code),
            body.fieldErrors?.map((issue) => ({
              ...issue,
              message: issue.message || validationMessage(locale, issue.code),
            })),
          ),
        );
        return;
      }
      const message = typeof payload === 'string' ? payload : exception.message;
      response.status(status).json(errorBody(request, statusCode(status), message));
      return;
    }

    const unique = exception as { code?: string };
    if (unique?.code === 'P2002') {
      response.status(HttpStatus.CONFLICT).json(
        errorBody(request, 'conflict', validationMessage(locale, 'custom')),
      );
      return;
    }

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json(
      errorBody(
        request,
        'internal_error',
        locale === 'ar' ? 'حدث خطأ غير متوقع' : 'Something went wrong',
      ),
    );
  }
}

function statusCode(status: number): string {
  if (status === 401) return 'unauthenticated';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not_found';
  if (status === 409) return 'conflict';
  if (status === 422) return 'validation_error';
  if (status === 429) return 'rate_limited';
  return 'request_failed';
}

export class ZodPipe implements PipeTransform {
  constructor(private readonly schema: ZodType) {}

  transform(value: unknown): unknown {
    const parsed = this.schema.safeParse(value ?? {});
    if (!parsed.success) {
      throw new HttpException(
        {
          code: 'validation_error',
          message: 'Validation failed',
          fieldErrors: parsed.error.issues.map((issue) => ({
            field: issue.path.join('.') || 'body',
            code: issue.code,
            message: '',
          })),
        },
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    return parsed.data;
  }
}
