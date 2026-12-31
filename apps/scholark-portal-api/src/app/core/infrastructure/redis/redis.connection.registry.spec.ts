import { Logger } from '@nestjs/common';

import { RedisConnectionRegistry } from './redis.connection.registry';

it('handles connection errors before connecting, bounds logging and reports recovery', async () => {
	const registry = new RedisConnectionRegistry({ connections: [{ name: 'default', url: 'redis://localhost' }] });
	const client = registry.getClient();
	const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
	const log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
	try {
		client.emit('error', new Error('redacted connection details'));
		client.emit('error', new Error('retry'));
		expect(warn).toHaveBeenCalledTimes(1);
		expect(warn.mock.calls[0][0]).not.toContain('redacted');
		client.emit('ready');
		expect(log).toHaveBeenCalledTimes(1);
		client.emit('error', new Error('new outage'));
		expect(warn).toHaveBeenCalledTimes(2);
	} finally {
		warn.mockRestore();
		log.mockRestore();
		await registry.onApplicationShutdown();
	}
});
