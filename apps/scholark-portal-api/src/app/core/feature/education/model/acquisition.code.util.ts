import {
	createCipheriv,
	createDecipheriv,
	createHash,
	createHmac,
	randomBytes
} from 'node:crypto';

export function normalizeAcquisitionCode(code: string): string {
	return code.trim().toUpperCase().replace(/[\s-]/g, '');
}

export function digestAcquisitionCode(code: string): string {
	return createHash('sha256').update(normalizeAcquisitionCode(code)).digest('hex');
}

export function getAcquisitionCodeSuffix(code: string): string {
	return normalizeAcquisitionCode(code).slice(-4);
}

function acquisitionCodeKey(): Buffer {
	const secret = process.env.ACQUISITION_CODE_ENCRYPTION_SECRET || process.env.AUTH_JWT_SECRET;
	if (!secret) throw new Error('Acquisition code encryption secret is missing.');
	return createHmac('sha256', secret).update('scholark/acquisition-codes/v1').digest();
}

export function encryptAcquisitionCode(code: string): string {
	const iv = randomBytes(12);
	const cipher = createCipheriv('aes-256-gcm', acquisitionCodeKey(), iv);
	const encrypted = Buffer.concat([iv, cipher.update(code, 'utf8'), cipher.final(), cipher.getAuthTag()]);
	return encrypted.toString('base64url');
}

export function decryptAcquisitionCode(value: string | null | undefined): string | undefined {
	if (!value) return undefined;
	const encrypted = Buffer.from(value, 'base64url');
	const decipher = createDecipheriv('aes-256-gcm', acquisitionCodeKey(), encrypted.subarray(0, 12));
	decipher.setAuthTag(encrypted.subarray(-16));
	return Buffer.concat([decipher.update(encrypted.subarray(12, -16)), decipher.final()]).toString('utf8');
}

export function digestAcquisitionRecipient(email: string): string {
	return createHmac('sha256', acquisitionCodeKey()).update('recipient:' + email.trim().toLowerCase()).digest('hex');
}
