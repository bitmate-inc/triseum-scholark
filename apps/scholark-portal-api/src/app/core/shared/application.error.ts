export type ApplicationErrorCode = 'invalid_input' | 'not_found' | 'conflict' | 'license_unavailable' | 'rate_limited';

// Only failures with a client-safe message should cross the delivery boundary.
export class ApplicationError extends Error {

	constructor(readonly code: ApplicationErrorCode, message: string) {
		super(message);
	}

}
