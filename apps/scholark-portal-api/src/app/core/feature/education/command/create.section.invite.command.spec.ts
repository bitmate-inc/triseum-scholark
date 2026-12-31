import { NotFoundException } from '@nestjs/common';

import { GameAcquisitionEventActorType } from '../../acquisition/model/game.acquisition.event.entity';
import type { AcquisitionCodeIssuer } from '../service/acquisition.code.issuer';
import { CreateSectionInviteCommand } from './create.section.invite.command';

function createContext() {
	const listingRepository = { findForInstructor: jest.fn() };
	const instructorUserRepository = { findByUserId: jest.fn().mockResolvedValue({ instructor: { id: 'instructor' }, user: { id: 'user' } }) };
	const issuer = { issue: jest.fn().mockResolvedValue(['test-code']) };
	return {
		command: new CreateSectionInviteCommand(
			instructorUserRepository as never,
			listingRepository as never,
			issuer as unknown as AcquisitionCodeIssuer,
		),
		listingRepository,
		issuer,
	};
}

describe(CreateSectionInviteCommand.name, () => {
	it('scopes issuance to the assigned instructor, section and listing', async () => {
		const { command, listingRepository, issuer } = createContext();
		listingRepository.findForInstructor.mockResolvedValue(null);

		await expect(command.execute('user', 'section', 'listing')).rejects.toThrow(NotFoundException);
		expect(listingRepository.findForInstructor).toHaveBeenCalledWith('listing', 'section', 'instructor');
		expect(issuer.issue).not.toHaveBeenCalled();
	});

	it('issues one code that expires at the earlier license cutoff', async () => {
		const { command, listingRepository, issuer } = createContext();
		const licenseEndAt = new Date(Date.now() + 86_400_000);
		const listing = { publishedAt: new Date(0), gameVersion: { game: { publishedAt: new Date(0) }, publishedAt: new Date(0), runUrl: "https://game.test" }, endAt: new Date(Date.now() + 172_800_000), licenseEndAt };
		listingRepository.findForInstructor.mockResolvedValue(listing);

		await expect(command.execute('user', 'section', 'listing')).resolves.toEqual({ code: 'test-code', expiresAt: licenseEndAt });
		expect(issuer.issue).toHaveBeenCalledWith(listing, licenseEndAt, 1, { id: 'user' }, GameAcquisitionEventActorType.USER);
	});
});
