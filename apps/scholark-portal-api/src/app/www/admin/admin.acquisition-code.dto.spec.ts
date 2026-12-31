import { AcquisitionCode } from '../../core/feature/education/model/acquisition.code.entity';
import { AdminAcquisitionCodeListItemResponseDto } from './admin.acquisition-code.dto';

describe('admin code status', () => {
	it('uses aggregate counts for consumed email invitations and keeps shared codes reusable', () => {
		const code = Object.assign(new AcquisitionCode(), { expiresAt: new Date(Date.now() + 60_000) });
		expect(AdminAcquisitionCodeListItemResponseDto.fromEntity(code, [], [], 3, 4))
			.toMatchObject({ status: 'active', redemptionCount: 3, eventCount: 4 });
		code.recipientEmailDigest = 'recipient';
		expect(AdminAcquisitionCodeListItemResponseDto.fromEntity(code, [], [], 1)).toMatchObject({ status: 'used' });
		expect(AdminAcquisitionCodeListItemResponseDto.fromEntity(code, [], [], 0)).toMatchObject({ status: 'active' });
	});
});
