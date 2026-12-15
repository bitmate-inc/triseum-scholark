import {
	BadRequestException,
	ForbiddenException,
	HttpException,
	HttpStatus,
	Inject,
	Injectable,
	NotFoundException,
	ServiceUnavailableException,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import type { RedisClientType } from '@redis/client';
import type { Transporter } from 'nodemailer';

import accountConfig from '../../../../../config/account';
import stripeConfig from '../../../../../config/stripe';
import { MikroOrmUnitOfWork } from '../../../../../lib/database/mikro.orm.unit.of.work';
import { MailerClient } from '../../../infrastructure/nodemailer/nodemailer.module';
import { RedisClient } from '../../../infrastructure/redis/redis.module';
import { GameAcquisitionEventActorType } from '../../game/model/game.acquisition.event.entity';
import { isGameVersionSupported } from '../../game/model/game.version.entity';
import { digestAcquisitionCode, digestAcquisitionRecipient } from '../model/acquisition.code.util';
import { SectionGameListingDesignatedPayor } from '../model/section.game.listing.entity';
import { AcquisitionCodeRepository } from '../repository/acquisition.code.repository';
import { InstructorUserRepository } from '../repository/instructor.user.repository';
import { SectionGameListingRepository } from '../repository/section.game.listing.repository';
import { AcquisitionCodeIssuer } from '../service/acquisition.code.issuer';

const reserveSend = `
	if redis.call('exists', KEYS[2]) == 1 or tonumber(redis.call('get', KEYS[1]) or '0') >= 20 then
		return 0
	end
	if redis.call('incr', KEYS[1]) == 1 then redis.call('expire', KEYS[1], 3600) end
	redis.call('set', KEYS[2], '1', 'EX', 60)
	return 1
`;

@Injectable()
export class EmailSectionAcquisitionLinkCommand {

	constructor(
		private readonly instructors: InstructorUserRepository,
		private readonly listings: SectionGameListingRepository,
		private readonly issuer: AcquisitionCodeIssuer,
		private readonly codes: AcquisitionCodeRepository,
		private readonly unitOfWork: MikroOrmUnitOfWork,
		@Inject(stripeConfig.KEY) private readonly stripe: ConfigType<typeof stripeConfig>,
		@Inject(accountConfig.KEY) private readonly account: ConfigType<typeof accountConfig>,
		@Inject(RedisClient()) private readonly redis: RedisClientType,
		@Inject(MailerClient()) private readonly mailer: Transporter,
	) {}

	async execute(input: {
		userId: string; sectionId: string; listingId: string; email: string; locale: 'en' | 'es'; origin?: string;
	}): Promise<void> {
		const portal = new URL(this.stripe.portalUrl!);
		if (input.origin !== portal.origin) throw new ForbiddenException();
		const link = await this.instructors.findByUserId(input.userId);
		const listing = link && await this.listings.findForInstructor(input.listingId, input.sectionId, link.instructor.id!);
		if (!listing) throw new NotFoundException('Section game listing not found.');
		const now = new Date();
		if (listing.revisionOf || !listing.canBeAcquired(now) || !isGameVersionSupported(listing.gameVersion, now)
			|| (listing.customization && !listing.customization.isPublished(now))) {
			throw new BadRequestException('The section game is not open for acquisitions.');
		}

		const recipient = input.email.trim().toLowerCase();
		const rateKey = `section-invite:{${input.userId}}`;
		const allowed = await this.redis.eval(reserveSend, {
			keys: [rateKey, `${rateKey}:${input.listingId}:${digestAcquisitionRecipient(recipient)}`],
			arguments: [],
		});
		if (allowed !== 1) throw new HttpException('Invitation limit reached. Try again later.', HttpStatus.TOO_MANY_REQUESTS);

		const funded = listing.designatedPayor === SectionGameListingDesignatedPayor.INSTITUTION;
		const url = new URL(`${input.locale === 'es' ? '/es' : ''}/section/listing/${input.listingId}/acquire`, portal);
		const supportEnd = listing.gameVersion.supportedUntil
			? Date.parse(`${listing.gameVersion.supportedUntil}T00:00:00Z`) + 86_400_000 : Infinity;
		const expiresAt = new Date(Math.min(now.getTime() + 7 * 86_400_000, listing.endAt.getTime(), listing.licenseEndAt?.getTime() ?? Infinity, supportEnd));
		const [code] = funded ? await this.issuer.issue(
			listing, expiresAt, 1, link!.user, GameAcquisitionEventActorType.USER, recipient,
		) : [];
		if (code) url.hash = new URLSearchParams({ code }).toString();

		const title = listing.gameVersion.game.title.replace(/[\r\n]/g, ' ');
		const es = input.locale === 'es';
		const nextStep = funded
			? es ? 'Inicia sesión con esta dirección de correo y canjea tu invitación de un solo uso.' : 'Sign in with this email address and redeem your single-use invitation.'
			: es ? 'Inicia sesión para continuar a la compra.' : 'Sign in to continue to checkout.';
		const expiry = funded ? `\n\n${es ? 'La invitación vence el' : 'The invitation expires on'} ${new Intl.DateTimeFormat(input.locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(expiresAt)} UTC.` : '';
		try {
			const info = await this.mailer.sendMail({
				from: this.account.confirmEmailFrom,
				to: recipient,
				subject: es ? `Invitación a ${title}` : `Invitation to ${title}`,
				text: `${title} · ${listing.section.name}\n\n${nextStep}\n${url.href}${expiry}`,
			});
			if (info?.rejected?.length) throw new Error('Mail rejected');
		} catch {
			if (code) await this.revoke(code);
			throw new ServiceUnavailableException('The invitation email could not be sent.');
		}
	}

	private async revoke(code: string): Promise<void> {
		await this.unitOfWork.transactional(async () => {
			const invitation = await this.codes.findForRedemption(digestAcquisitionCode(code));
			const locked = invitation?.id && await this.codes.findForRevocation(invitation.id);
			if (locked) {
				locked.revokedAt = new Date();
				await this.codes.save(locked);
			}
		});
	}

}
