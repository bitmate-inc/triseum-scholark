import {
	Controller,
	Get,
	HttpCode,
	HttpStatus,
	Inject,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
	DiskHealthIndicator,
	HealthCheck,
	HealthCheckService,
	HealthIndicatorService,
	MemoryHealthIndicator,
	MikroOrmHealthIndicator,
} from '@nestjs/terminus';
import type { RedisClientType } from '@redis/client';

import { RedisClient } from '../../core/infrastructure/redis/redis.module';

@ApiTags('Health')
@Controller('api/v1/health')
export class HealthController {

	constructor(
		private readonly health: HealthCheckService,
		private readonly indicators: HealthIndicatorService,
		@Inject(RedisClient()) private readonly redis: RedisClientType,
		private readonly database: MikroOrmHealthIndicator,
		private readonly disk: DiskHealthIndicator,
		private readonly memory: MemoryHealthIndicator,
	) { }

	@Get('alive')
	@ApiOperation({ summary: 'Check whether the API process is alive' })
	alive(): void { }

	private async checkRedis() {
		const status = this.indicators.check('redis');
		if (!this.redis.isReady) return status.down();
		const controller = new AbortController();
		let timer: ReturnType<typeof setTimeout> | undefined;
		try {
			const pong = await Promise.race([
				this.redis.withAbortSignal(controller.signal).ping(),
				new Promise<null>((resolve) => {
					timer = setTimeout(() => {
						controller.abort();
						resolve(null);
					}, 1500);
				}),
			]);
			return pong === 'PONG' ? status.up() : status.down();
		} catch {
			return status.down();
		} finally {
			clearTimeout(timer);
		}
	}

	@Get('status')
	@HttpCode(HttpStatus.OK)
	@HealthCheck()
	@ApiOperation({ summary: 'Check API service health' })
	async check() {
		return await this.health.check([
			() => this.checkRedis(),
			() => this.database.pingCheck('database', { timeout: 1500 }),
			() => this.disk.checkStorage('disk', { path: '/', thresholdPercent: 0.9, }),
			() => this.memory.checkHeap('memory', 150 * 1024 * 1024),
		]);
	}

}