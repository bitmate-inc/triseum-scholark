import { setTimeout } from 'node:timers/promises';

import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import type { RedisClientType } from '@redis/client';

import authConfig from '../../../../../../config/auth';
import { RedisClient } from '../../../redis/redis.module';

type StoredSession = {
	passport?: {
		user?: string;
	};
};

@Injectable()
export class RedisExpressSessionRevoker {

	constructor(
		@Inject(RedisClient()) private readonly redisClient: RedisClientType,
		@Inject(authConfig.KEY) private readonly auth: ConfigType<typeof authConfig>,
	) {}

	async revoke(userId: string): Promise<void> {
		for (let attempt = 1; ; attempt++) {
			try {
				await this.revokeMatchingSessions(userId);
				return;
			} catch (error) {
				if (attempt === 3) {
					throw error;
				}
				await setTimeout(100 * attempt);
			}
		}
	}

	private async revokeMatchingSessions(userId: string): Promise<void> {
		for await (const keys of this.redisClient.scanIterator({
			COUNT: 100,
			MATCH: `${this.auth.session.redisPrefix}*`,
		})) {
			if (keys.length === 0) {
				continue;
			}
			const values = await this.redisClient.mGet(keys);
			const matchingKeys = keys.filter((_, index) => hasPassportUser(values[index], userId));

			if (matchingKeys.length > 0) {
				await this.redisClient.del(matchingKeys);
			}
		}
	}

}

function hasPassportUser(value: string | null, userId: string): boolean {
	if (!value) {
		return false;
	}

	try {
		return (JSON.parse(value) as StoredSession).passport?.user?.split(':')[0] === userId;
	} catch {
		return false;
	}
}