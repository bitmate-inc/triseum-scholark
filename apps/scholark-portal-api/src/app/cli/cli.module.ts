import { Module } from '@nestjs/common';

import { ConfigModule } from '../core/infrastructure/config/config.module';
import { ExportEnvironmentCli } from './environment/export.environment.cli';
import { ImportTriseumCli } from './triseum/import.cli';

@Module({
	imports: [ConfigModule.forRoot()],
	providers: [ExportEnvironmentCli, ImportTriseumCli],
})
export class CliModule {
}