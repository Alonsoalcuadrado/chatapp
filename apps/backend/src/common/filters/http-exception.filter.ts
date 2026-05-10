import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus
} from '@nestjs/common';
import { Request, Response } from 'express';

interface ErrorResponseBody {
  message?: string | string[];
  error?: string;
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const body = this.getBody(exception);

    response.status(status).json({
      statusCode: status,
      message: body.message,
      error: body.error,
      path: request.url,
      timestamp: new Date().toISOString()
    });
  }

  private getBody(exception: unknown): ErrorResponseBody {
    if (!(exception instanceof HttpException)) {
      return {
        message: 'Internal server error',
        error: 'Internal Server Error'
      };
    }

    const response = exception.getResponse();

    if (typeof response === 'string') {
      return {
        message: response,
        error: exception.name
      };
    }

    if (this.isErrorResponse(response)) {
      return {
        message: response.message,
        error: response.error ?? exception.name
      };
    }

    return {
      message: exception.message,
      error: exception.name
    };
  }

  private isErrorResponse(value: unknown): value is ErrorResponseBody {
    if (typeof value !== 'object' || value === null) {
      return false;
    }

    return 'message' in value || 'error' in value;
  }
}
