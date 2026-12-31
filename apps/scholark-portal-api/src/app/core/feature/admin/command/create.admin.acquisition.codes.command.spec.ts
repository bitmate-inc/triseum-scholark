import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { GameAcquisitionEventActorType, GameAcquisitionEventType } from '../../acquisition/model/game.acquisition.event.entity';
import { GameAcquisitionEventRepository } from '../../acquisition/repository/game.acquisition.event.repository';
import {
	decryptAcquisitionCode,
	digestAcquisitionCode,
	getAcquisitionCodeSuffix
} from '../../education/model/acquisition.code.util';
import { SectionGameListingDesignatedPayor } from '../../education/model/section.game.listing.entity';
import { AcquisitionCodeRepository } from '../../education/repository/acquisition.code.repository';
import { SectionGameListingRepository } from '../../education/repository/section.game.listing.repository';
import { AcquisitionCodeIssuer } from '../../education/service/acquisition.code.issuer';
import { UserEntityRepository } from '../../user/repository/user.entity.repository';
import { CreateAdminAcquisitionCodesCommand } from './create.admin.acquisition.codes.command';

describe(CreateAdminAcquisitionCodesCommand.name, () => {
	afterEach(() => jest.restoreAllMocks());

	it('persists encrypted codes and digests, and records the issuing Admin', async () => {
		jest.replaceProperty(process, 'env', {
			...process.env, ACQUISITION_CODE_ENCRYPTION_SECRET: 'test-acquisition-code-encryption-secret',
		});
		const sectionGameListing = {
			designatedPayor: SectionGameListingDesignatedPayor.INSTITUTION,
			id: '00000000-0000-4000-8000-000000000001',
		};
		const actorUser = { id: '00000000-0000-4000-8000-000000000002' };
		const acquisitionCodeRepository = {
			create: jest.fn((data) => data),
			saveBatch: jest.fn().mockResolvedValue([]),
		};
		const sectionGameListingRepository = { findOneBy: jest.fn().mockResolvedValue(sectionGameListing) };
		const acquisitionEventRepository = { saveBatch: jest.fn().mockResolvedValue([]) };
		const userRepository = { findOneBy: jest.fn().mockResolvedValue(actorUser) };
		const unitOfWork = {
			transactional: jest.fn((work: () => Promise<unknown>) => work()),
		};
		const issuer = new AcquisitionCodeIssuer(
			acquisitionCodeRepository as unknown as AcquisitionCodeRepository,
			acquisitionEventRepository as unknown as GameAcquisitionEventRepository,
			unitOfWork as unknown as MikroOrmUnitOfWork,
			sectionGameListingRepository as unknown as SectionGameListingRepository,
		);
		const command = new CreateAdminAcquisitionCodesCommand(
			sectionGameListingRepository as unknown as SectionGameListingRepository,
			userRepository as unknown as UserEntityRepository,
			issuer,
		);

		const codeList = await command.execute({
			sectionGameListingId: sectionGameListing.id,
			expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
			quantity: 2,
		}, actorUser.id);

		expect(codeList).toHaveLength(2);
		expect(acquisitionCodeRepository.saveBatch).toHaveBeenCalledTimes(1);
		const persistedCodeList = acquisitionCodeRepository.create.mock.results.map(({ value }) => value);
		for (const [index, persistedCode] of persistedCodeList.entries()) {
			expect(persistedCode).toMatchObject({
				codeDigest: digestAcquisitionCode(codeList[index]),
				codeSuffix: getAcquisitionCodeSuffix(codeList[index]),
			});
			expect(persistedCode).not.toHaveProperty('code');
			expect(persistedCode.encryptedCode).not.toContain(codeList[index]);
			expect(decryptAcquisitionCode(persistedCode.encryptedCode)).toBe(codeList[index]);
		}
		const eventList = acquisitionEventRepository.saveBatch.mock.calls[0][0];
		expect(eventList).toHaveLength(2);
		expect(eventList[0]).toMatchObject({
			actorType: GameAcquisitionEventActorType.ADMIN,
			actorUser,
			eventType: GameAcquisitionEventType.CODE_ISSUED,
		});
	});
});