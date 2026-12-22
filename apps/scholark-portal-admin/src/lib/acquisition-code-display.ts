export function getAcquisitionCodeDisplay({
	code, codeSuffix, fullCodeAvailable, isEmailInvitation,
}: {
	code?: string;
	codeSuffix?: string;
	fullCodeAvailable?: boolean;
	isEmailInvitation?: boolean;
}) {
	// Older API versions put the display label in the code field.
	const maskedLabel = /^(Legacy code|Code|Email invitation) ending in (.{4})$/.exec(code ?? '');
	const invitation = isEmailInvitation ?? (maskedLabel?.[1] === 'Email invitation');
	const fullCode = fullCodeAvailable === false || invitation || maskedLabel ? undefined : code;
	const suffix = codeSuffix ?? maskedLabel?.[2];
	const label = invitation ? 'Email invitation' : 'Code';

	return {
		label: fullCode ?? (suffix ? `${label} ending in ${suffix}` : label),
		fullCode,
		invitation,
	};
}
