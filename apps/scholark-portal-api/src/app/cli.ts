import { CommandFactory } from 'nest-commander';

import { CliModule } from './cli/cli.module';

CommandFactory.run(CliModule, { logger: false }).catch((error: unknown) => {
	console.error(error instanceof Error ? error.message : error);
	process.exitCode = 1;
});