import type { EntityManager } from '@mikro-orm/postgresql';
import { NotFoundException } from '@nestjs/common';

import { GameAcquisitionEventActorType } from '../../game/model/game.acquisition.event.entity';
import { SectionGameListing } from '../model/section.game.listing.entity';
import type { GetInstructorProfileQuery } from '../query/get.instructor.portal.query';
import type { AcquisitionCodeIssuer } from '../service/acquisition.code.issuer';
import { CreateSectionInviteCommand } from './create.section.invite.command';

function createContext() {
	const entityManager = { findOne: jest.fn(), getReference: jest.fn().mockReturnValue({ id: 'user' }) };
	const profileQuery = { execute: jest.fn().mockResolvedValue({ id: 'instructor' }) };
	const issuer = { issue: jest.fn().mockResolvedValue(['test-code']) };
	return {
		command: new CreateSectionInviteCommand(
			entityManager as unknown as EntityManager,
			profileQuery as unknown as GetInstructorProfileQuery,
			issuer as unknown as AcquisitionCodeIssuer,
		),
		entityManager,
		issuer,
	};
}

describe(CreateSectionInviteCommand.name, () => {
	it('scopes issuance to the assigned instructor, section and listing', async () => {
		const { command, entityManager, issuer } = createContext();
		entityManager.findOne.mockResolvedValue(null);

		await expect(command.execute('user', 'section', 'listing')).rejects.toThrow(NotFoundException);
		expect(entityManager.findOne).toHaveBeenCalledWith(
			SectionGameListing,
			{ id: 'listing', section: { id: 'section', instructorList: 'instructor' } },
			expect.anything(),
		);
		expect(issuer.issue).not.toHaveBeenCalled();
	});

	it('issues one code that expires at the earlier license cutoff', async () => {
		const { command, entityManager, issuer } = createContext();
		const licenseEndAt = new Date(Date.now() + 86_400_000);
		const listing = { canBeAcquired: () => true, endAt: new Date(Date.now() + 172_800_000), licenseEndAt };
		entityManager.findOne.mockResolvedValue(listing);

		await expect(command.execute('user', 'section', 'listing')).resolves.toEqual({ code: 'test-code', expiresAt: licenseEndAt });
		expect(issuer.issue).toHaveBeenCalledWith(listing, licenseEndAt, 1, { id: 'user' }, GameAcquisitionEventActorType.USER);
	});
});
