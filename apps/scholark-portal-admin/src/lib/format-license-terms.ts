const dateTimeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function formatLicenseTerms({
	licenseDurationDays,
	licenseEndAt,
}: {
	licenseDurationDays?: number;
	licenseEndAt?: string;
}): string {
	if (licenseEndAt) {
		return `Until ${dateTimeFormat.format(new Date(licenseEndAt))}`;
	}
	if (licenseDurationDays != null) {
		return `${licenseDurationDays} ${licenseDurationDays === 1 ? 'day' : 'days'}`;
	}
	return '—';
}
