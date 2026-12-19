export function parseBrowserRuntimeUrl(value: unknown): URL | undefined {
	if (typeof value !== 'string' || value.length > 2048) return;
	try {
		const url = new URL(value);
		if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return url;
	} catch {
		return undefined;
	}
}
