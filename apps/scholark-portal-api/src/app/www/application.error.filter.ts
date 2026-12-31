import {
	type ArgumentsHost,
	BadRequestException,
	Catch,
	ConflictException,
	type ExceptionFilter,
	HttpException,
	HttpStatus,
	NotFoundException,
	UnauthorizedException,
} from '@nestjs/common';
import type { Response } from 'express';

import { ApplicationError, type ApplicationErrorCode } from '../core/shared/application.error';

const toHttpError: Record<ApplicationErrorCode, (message: string) => HttpException> = {
	invalid_input: message => new BadRequestException(message),
	not_found: message => new NotFoundException(message),
	conflict: message => new ConflictException(message),
	license_unavailable: message => new UnauthorizedException(message),
	rate_limited: message => new HttpException(message, HttpStatus.TOO_MANY_REQUESTS),
};

@Catch(ApplicationError)
export class ApplicationErrorFilter implements ExceptionFilter<ApplicationError> {

	catch(error: ApplicationError, host: ArgumentsHost): void {
		const exception = toHttpError[error.code](error.message);
		const statusCode = exception.getStatus();
		const body = exception.getResponse();
		host.switchToHttp().getResponse<Response>().status(statusCode).json(
			typeof body === 'string' ? { statusCode, message: body } : body,
		);
	}

}
