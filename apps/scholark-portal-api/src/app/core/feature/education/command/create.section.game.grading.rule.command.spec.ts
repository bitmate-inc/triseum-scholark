import { SectionGameGradingMethod } from '../model/section.game.grading.rule.entity';
import { CreateSectionGameGradingRuleCommand } from './create.section.game.grading.rule.command';

describe(CreateSectionGameGradingRuleCommand.name, () => {
	it.each([SectionGameGradingMethod.POINTS, SectionGameGradingMethod.COMPLETION_THRESHOLD])(
		'rejects saving the legacy %s method',
		async (method) => {
			const transactional = jest.fn();
			const command = new CreateSectionGameGradingRuleCommand({ transactional } as never, {} as never, {} as never, {} as never);

			await expect(command.execute({
				sectionId: 'section',
				sectionGameListingId: 'listing',
				userId: 'instructor',
				config: { schemaVersion: 1, progressSchemaVersion: 1, method, sectionIndexList: ['1'], scoreMaximum: 10 },
			})).rejects.toThrow('Grading rules can only award points per completed level.');
			expect(transactional).not.toHaveBeenCalled();
		},
	);

	it.each([false, true])('rejects saving with both grade formats or neither (both: %s)', async (both) => {
		const transactional = jest.fn();
		const command = new CreateSectionGameGradingRuleCommand({ transactional } as never, {} as never, {} as never, {} as never);

		await expect(command.execute({
			sectionId: 'section',
			sectionGameListingId: 'listing',
			userId: 'instructor',
			config: {
				schemaVersion: 1,
				progressSchemaVersion: 1,
				method: SectionGameGradingMethod.COMPLETION_POINTS,
				sectionIndexList: ['1'],
				scoreMaximum: 10,
				levelPoints: { '1': 10 },
				letterGradeRanges: both ? [{ minimum: 0, maximum: 10, value: 'A' }] : [],
				passFailRanges: both ? [{ minimum: 0, maximum: 10, value: 'pass' }] : [],
			},
		})).rejects.toThrow('Configure either letter-grade ranges or pass/fail ranges.');
		expect(transactional).not.toHaveBeenCalled();
	});
});
