import { EntityRepository } from '@mikro-orm/core';

import { MikroOrmTransactionContext } from '../../../../../lib/database/mikro.orm.transaction.context';
import { User } from '../../user/model/user.entity';
import { AcquisitionCode } from '../model/acquisition.code.entity';
import { AcquisitionCodeRedemption } from '../model/acquisition.code.redemption.entity';
import { digestAcquisitionRecipient } from '../model/acquisition.code.util';
import { AcquisitionCodeRepository } from './acquisition.code.repository';

describe(AcquisitionCodeRepository.name, () => {
	it('records the same code redemption for multiple users', async () => {
		const acquisitionCode = { id: 'code-id', expiresAt: new Date(Date.now() + 60_000) } as AcquisitionCode;
		const redemptionRepository = {
			findOne: jest.fn().mockResolvedValue(undefined),
		};
		const entityManager = {
			getRepository: jest.fn().mockReturnValue(redemptionRepository),
			getReference: jest.fn((entity, id) => ({ entity, id })),
			persist: jest.fn(),
			flush: jest.fn().mockResolvedValue(undefined),
		};
		const codeRepository = {
			findOne: jest.fn().mockResolvedValue(acquisitionCode),
			getEntityManager: jest.fn().mockReturnValue(entityManager),
		};
		const transactionContext = {
			getEntityManager: jest.fn().mockReturnValue(undefined),
		};
		const repository = new AcquisitionCodeRepository(
			codeRepository as unknown as EntityRepository<AcquisitionCode>,
			transactionContext as unknown as MikroOrmTransactionContext,
		);
		const redeemedAt = new Date();

		const firstRedemption = await repository.claim(acquisitionCode, 'user-one', redeemedAt);
		const secondRedemption = await repository.claim(acquisitionCode, 'user-two', redeemedAt);

		expect(firstRedemption).toBeInstanceOf(AcquisitionCodeRedemption);
		expect(secondRedemption).toBeInstanceOf(AcquisitionCodeRedemption);
		expect(firstRedemption).toMatchObject({ acquisitionCode, redeemedAt, redeemedBy: { entity: User, id: 'user-one' } });
		expect(secondRedemption).toMatchObject({ acquisitionCode, redeemedAt, redeemedBy: { entity: User, id: 'user-two' } });
		expect(entityManager.persist).toHaveBeenCalledTimes(2);
		expect(entityManager.flush).toHaveBeenCalledTimes(2);
	});

	it('restricts a recipient-bound code to an active matching account and a single claim', async () => {
		const previousSecret = process.env.ACQUISITION_CODE_ENCRYPTION_SECRET;
		process.env.ACQUISITION_CODE_ENCRYPTION_SECRET = 'test-secret-for-recipient-digest';
		try {
			const code = Object.assign(new AcquisitionCode(), {
				id: 'code-id', expiresAt: new Date('2030-01-02'), recipientEmailDigest: digestAcquisitionRecipient('student@example.test'),
			});
			const redeemedAt = new Date('2030-01-01');
			const redemptionRepository = { findOne: jest.fn().mockResolvedValueOnce(undefined).mockResolvedValueOnce({}) };
			const entityManager = {
				getRepository: jest.fn().mockReturnValue(redemptionRepository),
				getReference: jest.fn(), persist: jest.fn(), flush: jest.fn(),
			};
			const repository = new AcquisitionCodeRepository({
				findOne: jest.fn().mockResolvedValue(code), getEntityManager: () => entityManager,
			} as never, { getEntityManager: () => undefined } as never);
			await expect(repository.claim(code, 'wrong-user', redeemedAt, { email: 'different@example.test', isActive: () => true })).resolves.toBeUndefined();
			await expect(repository.claim(code, 'pending-user', redeemedAt, { email: 'student@example.test', isActive: () => false })).resolves.toBeUndefined();
			const recipient = { email: 'Student@example.test', isActive: () => true };
			await expect(repository.claim(code, 'student', redeemedAt, recipient)).resolves.toBeInstanceOf(AcquisitionCodeRedemption);
			await expect(repository.claim(code, 'student', redeemedAt, recipient)).resolves.toBeUndefined();
			expect(redemptionRepository.findOne).toHaveBeenNthCalledWith(1, { acquisitionCode: code });
			expect(entityManager.persist).toHaveBeenCalledTimes(1);
		} finally {
			if (previousSecret === undefined) delete process.env.ACQUISITION_CODE_ENCRYPTION_SECRET;
			else process.env.ACQUISITION_CODE_ENCRYPTION_SECRET = previousSecret;
		}
	});
});