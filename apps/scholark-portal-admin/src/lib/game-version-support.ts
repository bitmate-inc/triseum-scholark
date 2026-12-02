export function gameVersionSupportSuffix({ supportedUntil }: { supportedUntil?: string }): string {
	return supportedUntil && supportedUntil < new Date().toISOString().slice(0, 10)
		? ' · Support ended'
		: '';
}
