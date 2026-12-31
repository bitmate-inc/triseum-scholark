import { createTransport } from 'nodemailer';

import { EmailSectionAcquisitionLinkCommand } from './email.section.acquisition.link.command';

const input = {
	userId: 'instructor', listingId: 'listing', sectionId: 'section', email: 'Student@example.test',
	locale: 'en' as const, origin: 'https://portal.example.test',
};

function setup(payor: 'institution' | 'student', limit = 1) {
	const instructor = { id: 'teacher' };
	const listing = {
		designatedPayor: payor, startAt: new Date(0), publishedAt: new Date(0),
		gameVersion: { runUrl: 'https://example.test', publishedAt: new Date(0), game: { title: 'Example game', publishedAt: new Date(0) } },
		section: { name: 'Example section' },
		endAt: new Date('2099-12-31'), licenseEndAt: new Date('2099-12-30'),
	};
	const find = jest.fn().mockResolvedValue(listing);
	const issue = jest.fn().mockResolvedValue(['ABCDEF-123456-ABCDEF-123456']);
	const transport = createTransport({ jsonTransport: true });
	const sendMail = jest.fn(transport.sendMail.bind(transport));
	const evalScript = jest.fn().mockResolvedValue(limit);
	const locked = { revokedAt: undefined as Date | undefined };
	const save = jest.fn();
	const hasRedemption = jest.fn().mockResolvedValue(false);
	const command = new EmailSectionAcquisitionLinkCommand(
		{ findByUserId: jest.fn().mockResolvedValue({ instructor, user: input.userId }) } as never,
		{ findForInstructor: find } as never,
		{ issue } as never,
		{ findForRedemption: jest.fn().mockResolvedValue({ id: 'issued-id' }), findForRevocation: jest.fn().mockResolvedValue(locked), hasRedemption, save } as never,
		{ transactional: async (work: () => Promise<void>) => work() } as never,
		{ portalUrl: input.origin } as never,
		{ confirmEmailFrom: 'portal@example.test' } as never,
		{ eval: evalScript } as never,
		{ sendMail } as never,
	);
	return { command, find, issue, evalScript, sendMail, save, locked, hasRedemption };
}

describe(EmailSectionAcquisitionLinkCommand.name, () => {
	let previousSecret: string | undefined;
	beforeEach(() => {
		previousSecret = process.env.ACQUISITION_CODE_ENCRYPTION_SECRET;
		process.env.ACQUISITION_CODE_ENCRYPTION_SECRET = 'test-acquisition-invitation-secret';
	});
	afterEach(() => {
		if (previousSecret === undefined) delete process.env.ACQUISITION_CODE_ENCRYPTION_SECRET;
		else process.env.ACQUISITION_CODE_ENCRYPTION_SECRET = previousSecret;
	});

	it.each(['student', 'institution'] as const)('sends a %s acquisition email via the local mail transport', async (payor) => {
		const { command, find, issue, sendMail } = setup(payor);
		await expect(command.execute(input)).resolves.toBeUndefined();
		expect(find).toHaveBeenCalledWith(input.listingId, input.sectionId, 'teacher');
		expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({ to: 'student@example.test' }));
		const [message] = sendMail.mock.calls[0]!;
		expect(message.text).toContain('/section/listing/listing/acquire');
		if (payor === 'institution') {
			expect(issue).toHaveBeenCalledWith(expect.anything(), expect.any(Date), 1, input.userId, expect.anything(), 'student@example.test');
			expect(message.text).toContain('#code=');
		} else {
			expect(issue).not.toHaveBeenCalled();
			expect(message.text).not.toContain('#code=');
		}
	});

	it('rejects unauthorized origins and listings outside the instructor’s section', async () => {
		const { command, sendMail, find, evalScript } = setup('institution');
		await expect(command.execute({ ...input, origin: 'https://other.example.test' })).rejects.toMatchObject({ status: 403 });
		find.mockResolvedValueOnce(undefined);
		await expect(command.execute(input)).rejects.toMatchObject({ status: 404 });
		expect(evalScript).not.toHaveBeenCalled();
		expect(sendMail).not.toHaveBeenCalled();
	});

	it('stops before issuing a code when the shared send limit is exhausted', async () => {
		const { command, issue, sendMail } = setup('institution', 0);
		await expect(command.execute(input)).rejects.toMatchObject({ status: 429 });
		expect(issue).not.toHaveBeenCalled();
		expect(sendMail).not.toHaveBeenCalled();
	});

	it('preserves a redeemed invitation if the transport reports a late failure', async () => {
		const { command, sendMail, save, locked, hasRedemption } = setup('institution');
		hasRedemption.mockResolvedValue(true);
		sendMail.mockRejectedValueOnce(new Error('Mail unavailable'));
		await expect(command.execute(input)).rejects.toMatchObject({ status: 503 });
		expect(save).not.toHaveBeenCalled();
		expect(locked.revokedAt).toBeUndefined();
	});

	it('revokes an issued invitation after a mail failure', async () => {
		const { command, sendMail, save, locked } = setup('institution');
		sendMail.mockImplementationOnce(() => { throw new Error('Mail unavailable'); });
		await expect(command.execute(input)).rejects.toMatchObject({ status: 503 });
		expect(save).toHaveBeenCalledWith(locked);
		expect(locked.revokedAt).toBeInstanceOf(Date);
	});
});
