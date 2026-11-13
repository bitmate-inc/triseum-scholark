import {
	SupportTicketCategory,
	SupportTicketStatus,
	SupportTicketUrgency
} from '../../core/feature/support/model/support.ticket.entity';
import { SupportTicketDetailResponseDto } from './support.dto';

describe(SupportTicketDetailResponseDto.name, () => {
	it('returns the saved game version for support triage', () => {
		const detail = {
			eventList: [],
			messageList: [],
			ticket: {
				category: SupportTicketCategory.GAME_TECHNICAL_SUPPORT,
				createdAt: new Date(),
				gameTitleSnapshot: 'Econland',
				gameVersionSnapshot: '2.1.0',
				id: 'ticket-id',
				lastActivityAt: new Date(),
				requester: { email: 'user@example.com', id: 'user-id' },
				status: SupportTicketStatus.OPEN,
				subject: 'Game freezes on load',
				urgency: SupportTicketUrgency.NORMAL,
			},
		} as never;

		expect(SupportTicketDetailResponseDto.fromDetail(detail, true)).toMatchObject({
			gameTitle: 'Econland',
			gameVersion: '2.1.0',
		});
	});
});