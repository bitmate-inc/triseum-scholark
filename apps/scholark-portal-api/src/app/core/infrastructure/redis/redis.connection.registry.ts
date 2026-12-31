import {
	Injectable,
	Logger,
	OnApplicationShutdown
} from '@nestjs/common';
import { createClient, RedisClientOptions } from '@redis/client';

import {
	DEFAULT_NAME,
	RedisConnectionConfig,
	RedisModuleConfig
} from './redis.module.config';

type ManagedRedisClient = ReturnType<typeof createClient>;
export const DEFAULT_CONNECTION = DEFAULT_NAME;

@Injectable()
export class RedisConnectionRegistry implements OnApplicationShutdown {

	private readonly logger = new Logger(RedisConnectionRegistry.name);
	private readonly clientMap: Map<string, ManagedRedisClient>;
	private readonly configMap: Map<string, RedisClientOptions>;

	constructor(private readonly config: RedisModuleConfig) {
		this.configMap = config.connections.reduce<Map<string, RedisClientOptions>>((result, connection) => {
			result.set(connection.name, toRedisClientOptions(connection));
			return result;
		}, new Map<string, RedisClientOptions>());
		this.clientMap = config.connections.reduce<Map<string, ManagedRedisClient>>((result, connection) => {
			const client = createClient(this.getConfig(connection.name));
			let unavailable = false;
			client.on('error', () => {
				// Avoid logging connection URLs or repeating the same outage on every retry.
				if (!unavailable) this.logger.warn(`Redis connection "${connection.name}" reported an error`);
				unavailable = true;
			});
			client.on('ready', () => {
				if (unavailable) this.logger.log(`Redis connection "${connection.name}" recovered`);
				unavailable = false;
			});
			result.set(connection.name, client);
			return result;
		}, new Map<string, ManagedRedisClient>());
	}

	getConfig(connectionName: string = DEFAULT_CONNECTION): RedisClientOptions {
		const normalizedConnectionName = normalizeConnectionName(connectionName);
		const config = this.configMap.get(normalizedConnectionName);

		if (!config) {
			throw new Error(`[RedisModule] Missing config for connection "${normalizedConnectionName}"`);
		}

		return config;
	}

	getClient(connectionName: string = DEFAULT_CONNECTION): ManagedRedisClient {
		const normalizedConnectionName = normalizeConnectionName(connectionName);
		const client = this.clientMap.get(normalizedConnectionName);

		if (!client) {
			throw new Error(`[RedisModule] Missing config for connection "${normalizedConnectionName}"`);
		}

		return client;
	}

	hasClient(connectionName: string = DEFAULT_CONNECTION): boolean {
		return this.clientMap.has(normalizeConnectionName(connectionName));
	}

	getConnectionNames(): string[] {
		return Array.from(this.clientMap.keys());
	}

	async onApplicationShutdown(): Promise<void> {
		await Promise.all(Array.from(this.clientMap.values()).map(async (client) => {
			if (client.isOpen) {
				if (client.isReady) await client.close();
				else client.destroy();
			}
		}));
	}

}

function toRedisClientOptions(connection: RedisConnectionConfig): RedisClientOptions {
	const redisOptions = { disableOfflineQueue: true, ...connection };
	delete (redisOptions as { name?: string }).name;
	return redisOptions;
}

function normalizeConnectionName(connectionName?: string): string {
	if (!connectionName || connectionName.trim().length === 0) {
		return DEFAULT_CONNECTION;
	}

	return connectionName;
}