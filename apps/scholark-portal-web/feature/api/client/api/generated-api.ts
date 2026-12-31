import { api } from "./api-base";
const injectedRtkApi = api.injectEndpoints({
	endpoints: (build) => ({
		adminGetSession: build.query<
			AdminGetSessionApiResponse,
			AdminGetSessionApiArg
		>({
			query: () => ({ url: `/api/v1/admin/session` }),
		}),
		adminGetUserList: build.query<
			AdminGetUserListApiResponse,
			AdminGetUserListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/users`,
				params: {
					sort: queryArg.sort,
					status: queryArg.status,
					limit: queryArg.limit,
					offset: queryArg.offset,
					q: queryArg.q,
					id: queryArg.id,
				},
			}),
		}),
		adminGetUser: build.query<AdminGetUserApiResponse, AdminGetUserApiArg>({
			query: (queryArg) => ({ url: `/api/v1/admin/users/${queryArg.id}` }),
		}),
		adminGetAcquisitionList: build.query<
			AdminGetAcquisitionListApiResponse,
			AdminGetAcquisitionListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/billing/acquisitions`,
				params: {
					sort: queryArg.sort,
					mechanism: queryArg.mechanism,
					userId: queryArg.userId,
					gameId: queryArg.gameId,
					limit: queryArg.limit,
					offset: queryArg.offset,
					q: queryArg.q,
					id: queryArg.id,
				},
			}),
		}),
		adminGetAcquisitionReport: build.query<
			AdminGetAcquisitionReportApiResponse,
			AdminGetAcquisitionReportApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/billing/acquisition-report`,
				params: {
					from: queryArg["from"],
					to: queryArg.to,
				},
			}),
		}),
		adminGetAcquisition: build.query<
			AdminGetAcquisitionApiResponse,
			AdminGetAcquisitionApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/billing/acquisitions/${queryArg.id}`,
			}),
		}),
		adminGetPaymentAttemptList: build.query<
			AdminGetPaymentAttemptListApiResponse,
			AdminGetPaymentAttemptListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/billing/payment-attempts`,
				params: {
					sort: queryArg.sort,
					status: queryArg.status,
					limit: queryArg.limit,
					offset: queryArg.offset,
					q: queryArg.q,
					id: queryArg.id,
				},
			}),
		}),
		adminBillingGetPaymentAttempt: build.query<
			AdminBillingGetPaymentAttemptApiResponse,
			AdminBillingGetPaymentAttemptApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/billing/payment-attempts/${queryArg.id}`,
			}),
		}),
		adminGetLicenseList: build.query<
			AdminGetLicenseListApiResponse,
			AdminGetLicenseListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/billing/licenses`,
				params: {
					sort: queryArg.sort,
					status: queryArg.status,
					limit: queryArg.limit,
					offset: queryArg.offset,
					q: queryArg.q,
					id: queryArg.id,
				},
			}),
		}),
		adminGetAcquisitionCodeList: build.query<
			AdminGetAcquisitionCodeListApiResponse,
			AdminGetAcquisitionCodeListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/billing/acquisition-codes`,
				params: {
					sort: queryArg.sort,
					institutionId: queryArg.institutionId,
					status: queryArg.status,
					limit: queryArg.limit,
					offset: queryArg.offset,
					q: queryArg.q,
					id: queryArg.id,
				},
			}),
		}),
		adminGetAcquisitionCode: build.query<
			AdminGetAcquisitionCodeApiResponse,
			AdminGetAcquisitionCodeApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/acquisition-codes/${queryArg.id}`,
				params: {
					redemptionOffset: queryArg.redemptionOffset,
					eventOffset: queryArg.eventOffset,
				},
			}),
		}),
		adminCreateAcquisitionCodes: build.mutation<
			AdminCreateAcquisitionCodesApiResponse,
			AdminCreateAcquisitionCodesApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/acquisition-codes`,
				method: "POST",
				body: queryArg.createAdminAcquisitionCodesRequestDto,
			}),
		}),
		adminRevokeAcquisitionCode: build.mutation<
			AdminRevokeAcquisitionCodeApiResponse,
			AdminRevokeAcquisitionCodeApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/acquisition-codes/${queryArg.id}/revoke`,
				method: "PATCH",
				body: queryArg.revokeAdminAcquisitionCodeRequestDto,
			}),
		}),
		adminGetPublisherList: build.query<
			AdminGetPublisherListApiResponse,
			AdminGetPublisherListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/publishers`,
				params: {
					sort: queryArg.sort,
					limit: queryArg.limit,
					offset: queryArg.offset,
					q: queryArg.q,
					id: queryArg.id,
				},
			}),
		}),
		adminCreatePublisher: build.mutation<
			AdminCreatePublisherApiResponse,
			AdminCreatePublisherApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/publishers`,
				method: "POST",
				body: queryArg.createAdminPublisherRequestDto,
			}),
		}),
		adminUpdatePublisher: build.mutation<
			AdminUpdatePublisherApiResponse,
			AdminUpdatePublisherApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/publishers/${queryArg.id}`,
				method: "PATCH",
				body: queryArg.updateAdminPublisherRequestDto,
			}),
		}),
		adminGetPublisherById: build.query<
			AdminGetPublisherByIdApiResponse,
			AdminGetPublisherByIdApiArg
		>({
			query: (queryArg) => ({ url: `/api/v1/admin/publishers/${queryArg.id}` }),
		}),
		adminCatalogGetGameVersionOptions: build.query<
			AdminCatalogGetGameVersionOptionsApiResponse,
			AdminCatalogGetGameVersionOptionsApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/game-version-options`,
				params: {
					limit: queryArg.limit,
					offset: queryArg.offset,
					q: queryArg.q,
					id: queryArg.id,
				},
			}),
		}),
		adminGetGameList: build.query<
			AdminGetGameListApiResponse,
			AdminGetGameListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/games`,
				params: {
					sort: queryArg.sort,
					publisherId: queryArg.publisherId,
					publication: queryArg.publication,
					limit: queryArg.limit,
					offset: queryArg.offset,
					q: queryArg.q,
					id: queryArg.id,
				},
			}),
		}),
		adminCreateGame: build.mutation<
			AdminCreateGameApiResponse,
			AdminCreateGameApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/games`,
				method: "POST",
				body: queryArg.createAdminGameRequestDto,
			}),
		}),
		adminUpdateGame: build.mutation<
			AdminUpdateGameApiResponse,
			AdminUpdateGameApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/games/${queryArg.id}`,
				method: "PATCH",
				body: queryArg.updateAdminGameRequestDto,
			}),
		}),
		adminGetGameById: build.query<
			AdminGetGameByIdApiResponse,
			AdminGetGameByIdApiArg
		>({
			query: (queryArg) => ({ url: `/api/v1/admin/games/${queryArg.id}` }),
		}),
		adminCreateGameVersion: build.mutation<
			AdminCreateGameVersionApiResponse,
			AdminCreateGameVersionApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/games/${queryArg.id}/versions`,
				method: "POST",
				body: queryArg.createAdminGameVersionRequestDto,
			}),
		}),
		adminUpdateGameVersion: build.mutation<
			AdminUpdateGameVersionApiResponse,
			AdminUpdateGameVersionApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/games/${queryArg.id}/versions/${queryArg.versionId}`,
				method: "PATCH",
				body: queryArg.updateAdminGameVersionRequestDto,
			}),
		}),
		adminCreatePublicGameListing: build.mutation<
			AdminCreatePublicGameListingApiResponse,
			AdminCreatePublicGameListingApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/games/${queryArg.id}/public-listings`,
				method: "POST",
				body: queryArg.createAdminPublicGameListingRequestDto,
			}),
		}),
		adminUpdatePublicGameListing: build.mutation<
			AdminUpdatePublicGameListingApiResponse,
			AdminUpdatePublicGameListingApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/games/${queryArg.id}/public-listings/${queryArg.listingId}`,
				method: "PATCH",
				body: queryArg.updateAdminPublicGameListingRequestDto,
			}),
		}),
		adminGetGameListingList: build.query<
			AdminGetGameListingListApiResponse,
			AdminGetGameListingListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/game-listings`,
				params: {
					sort: queryArg.sort,
					type: queryArg["type"],
					state: queryArg.state,
					openWindow: queryArg.openWindow,
					availability: queryArg.availability,
					limit: queryArg.limit,
					offset: queryArg.offset,
					q: queryArg.q,
					id: queryArg.id,
				},
			}),
		}),
		adminGetTaxonomyTermList: build.query<
			AdminGetTaxonomyTermListApiResponse,
			AdminGetTaxonomyTermListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/taxonomy`,
				params: {
					sort: queryArg.sort,
					type: queryArg["type"],
					limit: queryArg.limit,
					offset: queryArg.offset,
					q: queryArg.q,
					id: queryArg.id,
				},
			}),
		}),
		adminCreateTaxonomyTerm: build.mutation<
			AdminCreateTaxonomyTermApiResponse,
			AdminCreateTaxonomyTermApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/taxonomy`,
				method: "POST",
				body: queryArg.createAdminTaxonomyTermRequestDto,
			}),
		}),
		adminGetTaxonomyUsage: build.query<
			AdminGetTaxonomyUsageApiResponse,
			AdminGetTaxonomyUsageApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/taxonomy/${queryArg.pathId}/usage`,
				params: {
					limit: queryArg.limit,
					offset: queryArg.offset,
					q: queryArg.q,
					id: queryArg.queryId,
				},
			}),
		}),
		adminUpdateTaxonomyTerm: build.mutation<
			AdminUpdateTaxonomyTermApiResponse,
			AdminUpdateTaxonomyTermApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/taxonomy/${queryArg.id}`,
				method: "PATCH",
				body: queryArg.updateAdminTaxonomyTermRequestDto,
			}),
		}),
		adminGetInstitutionList: build.query<
			AdminGetInstitutionListApiResponse,
			AdminGetInstitutionListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/institutions`,
				params: {
					status: queryArg.status,
					sort: queryArg.sort,
					limit: queryArg.limit,
					offset: queryArg.offset,
					q: queryArg.q,
					id: queryArg.id,
				},
			}),
		}),
		adminCreateInstitution: build.mutation<
			AdminCreateInstitutionApiResponse,
			AdminCreateInstitutionApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/institutions`,
				method: "POST",
				body: queryArg.createAdminInstitutionRequestDto,
			}),
		}),
		adminGetInstitutionById: build.query<
			AdminGetInstitutionByIdApiResponse,
			AdminGetInstitutionByIdApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/institutions/${queryArg.id}`,
			}),
		}),
		adminUpdateInstitution: build.mutation<
			AdminUpdateInstitutionApiResponse,
			AdminUpdateInstitutionApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/institutions/${queryArg.id}`,
				method: "PATCH",
				body: queryArg.updateAdminInstitutionRequestDto,
			}),
		}),
		adminGetSectionList: build.query<
			AdminGetSectionListApiResponse,
			AdminGetSectionListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/sections`,
				params: {
					institutionId: queryArg.institutionId,
					courseId: queryArg.courseId,
					taxonomyTermId: queryArg.taxonomyTermId,
					status: queryArg.status,
					sort: queryArg.sort,
					limit: queryArg.limit,
					offset: queryArg.offset,
					q: queryArg.q,
					id: queryArg.id,
				},
			}),
		}),
		adminCreateSection: build.mutation<
			AdminCreateSectionApiResponse,
			AdminCreateSectionApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/sections`,
				method: "POST",
				body: queryArg.createAdminSectionRequestDto,
			}),
		}),
		adminEducationGetSectionRoster: build.query<
			AdminEducationGetSectionRosterApiResponse,
			AdminEducationGetSectionRosterApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/sections/${queryArg.id}/roster`,
			}),
		}),
		adminGetSectionById: build.query<
			AdminGetSectionByIdApiResponse,
			AdminGetSectionByIdApiArg
		>({
			query: (queryArg) => ({ url: `/api/v1/admin/sections/${queryArg.id}` }),
		}),
		adminUpdateSection: build.mutation<
			AdminUpdateSectionApiResponse,
			AdminUpdateSectionApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/sections/${queryArg.id}`,
				method: "PATCH",
				body: queryArg.updateAdminSectionRequestDto,
			}),
		}),
		adminCreateSectionGameListing: build.mutation<
			AdminCreateSectionGameListingApiResponse,
			AdminCreateSectionGameListingApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/section-game-listings`,
				method: "POST",
				body: queryArg.createAdminSectionGameListingRequestDto,
			}),
		}),
		adminGetSectionGameListingList: build.query<
			AdminGetSectionGameListingListApiResponse,
			AdminGetSectionGameListingListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/section-game-listings`,
				params: {
					institutionId: queryArg.institutionId,
					sectionId: queryArg.sectionId,
					courseId: queryArg.courseId,
					gameId: queryArg.gameId,
					gameVersionId: queryArg.gameVersionId,
					designatedPayor: queryArg.designatedPayor,
					availability: queryArg.availability,
					pricing: queryArg.pricing,
					state: queryArg.state,
					sort: queryArg.sort,
					openWindow: queryArg.openWindow,
					limit: queryArg.limit,
					offset: queryArg.offset,
					q: queryArg.q,
					id: queryArg.id,
				},
			}),
		}),
		adminGetSectionGameListingById: build.query<
			AdminGetSectionGameListingByIdApiResponse,
			AdminGetSectionGameListingByIdApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/section-game-listings/${queryArg.id}`,
				params: {
					includeRelated: queryArg.includeRelated,
				},
			}),
		}),
		adminUpdateSectionGameListing: build.mutation<
			AdminUpdateSectionGameListingApiResponse,
			AdminUpdateSectionGameListingApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/section-game-listings/${queryArg.id}`,
				method: "PATCH",
				body: queryArg.updateAdminSectionGameListingRequestDto,
			}),
		}),
		adminEducationGetSectionGameLicensePage: build.query<
			AdminEducationGetSectionGameLicensePageApiResponse,
			AdminEducationGetSectionGameLicensePageApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/section-game-listings/${queryArg.pathId}/licenses`,
				params: {
					limit: queryArg.limit,
					offset: queryArg.offset,
					q: queryArg.q,
					id: queryArg.queryId,
				},
			}),
		}),
		adminEducationExtendSectionGameLicenses: build.mutation<
			AdminEducationExtendSectionGameLicensesApiResponse,
			AdminEducationExtendSectionGameLicensesApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/section-game-listings/${queryArg.id}/licenses`,
				method: "PATCH",
				body: queryArg.extendSectionGameLicensesRequestDto,
			}),
		}),
		adminEducationGetSectionGameCodePage: build.query<
			AdminEducationGetSectionGameCodePageApiResponse,
			AdminEducationGetSectionGameCodePageApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/section-game-listings/${queryArg.pathId}/codes`,
				params: {
					limit: queryArg.limit,
					offset: queryArg.offset,
					q: queryArg.q,
					id: queryArg.queryId,
				},
			}),
		}),
		adminGetInstructorList: build.query<
			AdminGetInstructorListApiResponse,
			AdminGetInstructorListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/instructors`,
				params: {
					sort: queryArg.sort,
					institutionId: queryArg.institutionId,
					limit: queryArg.limit,
					offset: queryArg.offset,
					q: queryArg.q,
					id: queryArg.id,
				},
			}),
		}),
		adminCreateInstructor: build.mutation<
			AdminCreateInstructorApiResponse,
			AdminCreateInstructorApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/instructors`,
				method: "POST",
				body: queryArg.createAdminInstructorRequestDto,
			}),
		}),
		adminGetInstructorById: build.query<
			AdminGetInstructorByIdApiResponse,
			AdminGetInstructorByIdApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/instructors/${queryArg.id}`,
			}),
		}),
		adminUpdateInstructor: build.mutation<
			AdminUpdateInstructorApiResponse,
			AdminUpdateInstructorApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/instructors/${queryArg.id}`,
				method: "PATCH",
				body: queryArg.updateAdminInstructorRequestDto,
			}),
		}),
		adminGetCourseList: build.query<
			AdminGetCourseListApiResponse,
			AdminGetCourseListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/courses`,
				params: {
					institutionId: queryArg.institutionId,
					status: queryArg.status,
					sort: queryArg.sort,
					limit: queryArg.limit,
					offset: queryArg.offset,
					q: queryArg.q,
					id: queryArg.id,
				},
			}),
		}),
		adminCreateCourse: build.mutation<
			AdminCreateCourseApiResponse,
			AdminCreateCourseApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/courses`,
				method: "POST",
				body: queryArg.createAdminCourseRequestDto,
			}),
		}),
		adminGetCourseById: build.query<
			AdminGetCourseByIdApiResponse,
			AdminGetCourseByIdApiArg
		>({
			query: (queryArg) => ({ url: `/api/v1/admin/courses/${queryArg.id}` }),
		}),
		adminUpdateCourse: build.mutation<
			AdminUpdateCourseApiResponse,
			AdminUpdateCourseApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/courses/${queryArg.id}`,
				method: "PATCH",
				body: queryArg.updateAdminCourseRequestDto,
			}),
		}),
		adminGameDocumentsResources: build.query<
			AdminGameDocumentsResourcesApiResponse,
			AdminGameDocumentsResourcesApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/games/${queryArg.gameId}/resources`,
			}),
		}),
		adminGameDocumentsCreateResource: build.mutation<
			AdminGameDocumentsCreateResourceApiResponse,
			AdminGameDocumentsCreateResourceApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/games/${queryArg.gameId}/resources`,
				method: "POST",
				body: queryArg.resourceRequestDto,
			}),
		}),
		adminGameDocumentsUpdateResource: build.mutation<
			AdminGameDocumentsUpdateResourceApiResponse,
			AdminGameDocumentsUpdateResourceApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/games/${queryArg.gameId}/resources/${queryArg.id}`,
				method: "PUT",
				body: queryArg.resourceRequestDto,
			}),
		}),
		adminGameDocumentsAgreements: build.query<
			AdminGameDocumentsAgreementsApiResponse,
			AdminGameDocumentsAgreementsApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/publishers/${queryArg.publisherId}/agreements`,
			}),
		}),
		adminGameDocumentsCreateAgreement: build.mutation<
			AdminGameDocumentsCreateAgreementApiResponse,
			AdminGameDocumentsCreateAgreementApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/publishers/${queryArg.publisherId}/agreements`,
				method: "POST",
				body: queryArg.agreementRequestDto,
			}),
		}),
		adminGameDocumentsUpdateAgreement: build.mutation<
			AdminGameDocumentsUpdateAgreementApiResponse,
			AdminGameDocumentsUpdateAgreementApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/publishers/${queryArg.publisherId}/agreements/${queryArg.id}`,
				method: "PUT",
				body: queryArg.agreementRequestDto,
			}),
		}),
		adminGameDocumentsAgreement: build.query<
			AdminGameDocumentsAgreementApiResponse,
			AdminGameDocumentsAgreementApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/games/${queryArg.gameId}/versions/${queryArg.versionId}/agreement`,
			}),
		}),
		adminGameDocumentsAssignAgreement: build.mutation<
			AdminGameDocumentsAssignAgreementApiResponse,
			AdminGameDocumentsAssignAgreementApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/games/${queryArg.gameId}/versions/${queryArg.versionId}/agreement`,
				method: "PUT",
				body: queryArg.agreementAssignmentDto,
			}),
		}),
		adminInstructorAccountCreateInvitation: build.mutation<
			AdminInstructorAccountCreateInvitationApiResponse,
			AdminInstructorAccountCreateInvitationApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/instructors/${queryArg.instructorId}/account/invitation`,
				method: "POST",
				body: queryArg.linkAdminInstructorAccountRequestDto,
			}),
		}),
		adminInstructorAccountLinkAccount: build.mutation<
			AdminInstructorAccountLinkAccountApiResponse,
			AdminInstructorAccountLinkAccountApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/instructors/${queryArg.instructorId}/account`,
				method: "POST",
				body: queryArg.linkAdminInstructorAccountRequestDto,
			}),
		}),
		adminPublisherMemberLinkMember: build.mutation<
			AdminPublisherMemberLinkMemberApiResponse,
			AdminPublisherMemberLinkMemberApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/publishers/${queryArg.publisherId}/members`,
				method: "POST",
				body: queryArg.linkAdminPublisherMemberRequestDto,
			}),
		}),
		adminSupportGetTicketList: build.query<
			AdminSupportGetTicketListApiResponse,
			AdminSupportGetTicketListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/support-tickets`,
				params: {
					sort: queryArg.sort,
					queue: queryArg.queue,
					q: queryArg.q,
					category: queryArg.category,
					status: queryArg.status,
					urgency: queryArg.urgency,
					limit: queryArg.limit,
					offset: queryArg.offset,
				},
			}),
		}),
		adminSupportGetTicket: build.query<
			AdminSupportGetTicketApiResponse,
			AdminSupportGetTicketApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/support-tickets/${queryArg.ticketId}`,
			}),
		}),
		adminSupportAddMessage: build.mutation<
			AdminSupportAddMessageApiResponse,
			AdminSupportAddMessageApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/support-tickets/${queryArg.ticketId}/messages`,
				method: "POST",
				body: queryArg.createAdminSupportTicketMessageRequestDto,
			}),
		}),
		adminSupportUpdateStatus: build.mutation<
			AdminSupportUpdateStatusApiResponse,
			AdminSupportUpdateStatusApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/support-tickets/${queryArg.ticketId}/status`,
				method: "PATCH",
				body: queryArg.updateSupportTicketStatusRequestDto,
			}),
		}),
		adminSupportUpdateUrgency: build.mutation<
			AdminSupportUpdateUrgencyApiResponse,
			AdminSupportUpdateUrgencyApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/support-tickets/${queryArg.ticketId}/urgency`,
				method: "PATCH",
				body: queryArg.updateSupportTicketUrgencyRequestDto,
			}),
		}),
		authGetSession: build.query<
			AuthGetSessionApiResponse,
			AuthGetSessionApiArg
		>({
			query: () => ({ url: `/api/v1/auth/session` }),
		}),
		authRegister: build.mutation<AuthRegisterApiResponse, AuthRegisterApiArg>({
			query: (queryArg) => ({
				url: `/api/v1/auth/register`,
				method: "POST",
				body: queryArg.registerRequestDto,
			}),
		}),
		authLogin: build.mutation<AuthLoginApiResponse, AuthLoginApiArg>({
			query: (queryArg) => ({
				url: `/api/v1/auth/login`,
				method: "POST",
				body: queryArg.loginRequestDto,
			}),
		}),
		authLogout: build.mutation<AuthLogoutApiResponse, AuthLogoutApiArg>({
			query: () => ({ url: `/api/v1/auth/logout`, method: "POST" }),
		}),
		authResendVerification: build.mutation<
			AuthResendVerificationApiResponse,
			AuthResendVerificationApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/auth/email/verification`,
				method: "POST",
				body: queryArg.emailRequestDto,
			}),
		}),
		authConfirmEmail: build.mutation<
			AuthConfirmEmailApiResponse,
			AuthConfirmEmailApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/auth/email/confirmation`,
				method: "POST",
				body: queryArg.tokenRequestDto,
			}),
		}),
		authRequestPasswordReset: build.mutation<
			AuthRequestPasswordResetApiResponse,
			AuthRequestPasswordResetApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/auth/password/reset`,
				method: "POST",
				body: queryArg.emailRequestDto,
			}),
		}),
		authResetPassword: build.mutation<
			AuthResetPasswordApiResponse,
			AuthResetPasswordApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/auth/password/reset/confirmation`,
				method: "POST",
				body: queryArg.resetPasswordRequestDto,
			}),
		}),
		gameAcquireGame: build.mutation<
			GameAcquireGameApiResponse,
			GameAcquireGameApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/catalog/game/acquisition`,
				method: "POST",
				body: queryArg.gameAcquisitionRequestDto,
			}),
		}),
		gameGetGameList: build.query<
			GameGetGameListApiResponse,
			GameGetGameListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/catalog/game`,
				params: {
					limit: queryArg.limit,
					offset: queryArg.offset,
					q: queryArg.q,
					id: queryArg.id,
				},
			}),
		}),
		gameGetFeaturedGameList: build.query<
			GameGetFeaturedGameListApiResponse,
			GameGetFeaturedGameListApiArg
		>({
			query: () => ({ url: `/api/v1/catalog/game/featured` }),
		}),
		gameGetGame: build.query<GameGetGameApiResponse, GameGetGameApiArg>({
			query: (queryArg) => ({ url: `/api/v1/catalog/game/${queryArg.slug}` }),
		}),
		institutionGetInstitutionList: build.query<
			InstitutionGetInstitutionListApiResponse,
			InstitutionGetInstitutionListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/catalog/institution`,
				params: {
					status: queryArg.status,
					limit: queryArg.limit,
					offset: queryArg.offset,
					q: queryArg.q,
					id: queryArg.id,
				},
			}),
		}),
		institutionGetInstitutionBySlug: build.query<
			InstitutionGetInstitutionBySlugApiResponse,
			InstitutionGetInstitutionBySlugApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/catalog/institution/by-slug/${queryArg.slug}`,
			}),
		}),
		institutionGetInstitutionById: build.query<
			InstitutionGetInstitutionByIdApiResponse,
			InstitutionGetInstitutionByIdApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/catalog/institution/${queryArg.id}`,
			}),
		}),
		courseGetCourseList: build.query<
			CourseGetCourseListApiResponse,
			CourseGetCourseListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/catalog/course`,
				params: {
					institutionId: queryArg.institutionId,
					status: queryArg.status,
					limit: queryArg.limit,
					offset: queryArg.offset,
					q: queryArg.q,
					id: queryArg.id,
				},
			}),
		}),
		courseGetCourseBySlug: build.query<
			CourseGetCourseBySlugApiResponse,
			CourseGetCourseBySlugApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/catalog/course/by-slug/${queryArg.slug}`,
			}),
		}),
		courseGetCourseById: build.query<
			CourseGetCourseByIdApiResponse,
			CourseGetCourseByIdApiArg
		>({
			query: (queryArg) => ({ url: `/api/v1/catalog/course/${queryArg.id}` }),
		}),
		sectionFindSections: build.query<
			SectionFindSectionsApiResponse,
			SectionFindSectionsApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/catalog/section/finder`,
				params: {
					availability: queryArg.availability,
					institutionId: queryArg.institutionId,
					q: queryArg.q,
					limit: queryArg.limit,
					offset: queryArg.offset,
				},
			}),
		}),
		sectionGetSectionList: build.query<
			SectionGetSectionListApiResponse,
			SectionGetSectionListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/catalog/section`,
				params: {
					institutionId: queryArg.institutionId,
					courseId: queryArg.courseId,
					taxonomyTermId: queryArg.taxonomyTermId,
					status: queryArg.status,
					limit: queryArg.limit,
					offset: queryArg.offset,
					q: queryArg.q,
					id: queryArg.id,
				},
			}),
		}),
		sectionGetSectionBySlug: build.query<
			SectionGetSectionBySlugApiResponse,
			SectionGetSectionBySlugApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/catalog/section/by-slug/${queryArg.slug}`,
			}),
		}),
		sectionGetSectionById: build.query<
			SectionGetSectionByIdApiResponse,
			SectionGetSectionByIdApiArg
		>({
			query: (queryArg) => ({ url: `/api/v1/catalog/section/${queryArg.id}` }),
		}),
		sectionGameListingRedeemAcquisitionCode: build.mutation<
			SectionGameListingRedeemAcquisitionCodeApiResponse,
			SectionGameListingRedeemAcquisitionCodeApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/catalog/section-game-listing/${queryArg.id}/redeem-code`,
				method: "POST",
				body: queryArg.redeemAcquisitionCodeRequestDto,
			}),
		}),
		sectionGameListingGetPreviousInvite: build.mutation<
			SectionGameListingGetPreviousInviteApiResponse,
			SectionGameListingGetPreviousInviteApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/catalog/section-game-listing/${queryArg.id}/previous-invite`,
				method: "POST",
				body: queryArg.redeemAcquisitionCodeRequestDto,
			}),
		}),
		sectionGameListingAcquireSectionGameListing: build.mutation<
			SectionGameListingAcquireSectionGameListingApiResponse,
			SectionGameListingAcquireSectionGameListingApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/catalog/section-game-listing/${queryArg.id}/acquisition`,
				method: "POST",
			}),
		}),
		sectionGameListingGetSectionGameListingList: build.query<
			SectionGameListingGetSectionGameListingListApiResponse,
			SectionGameListingGetSectionGameListingListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/catalog/section-game-listing`,
				params: {
					institutionId: queryArg.institutionId,
					sectionId: queryArg.sectionId,
					gameId: queryArg.gameId,
					taxonomyTermId: queryArg.taxonomyTermId,
					limit: queryArg.limit,
					offset: queryArg.offset,
					q: queryArg.q,
					id: queryArg.id,
				},
			}),
		}),
		sectionGameListingGetSectionGameListingById: build.query<
			SectionGameListingGetSectionGameListingByIdApiResponse,
			SectionGameListingGetSectionGameListingByIdApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/catalog/section-game-listing/${queryArg.id}`,
			}),
		}),
		stripeWebhookProcessWebhook: build.mutation<
			StripeWebhookProcessWebhookApiResponse,
			StripeWebhookProcessWebhookApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/stripe/webhook`,
				method: "POST",
				headers: {
					"stripe-signature": queryArg["stripe-signature"],
				},
			}),
		}),
		healthAlive: build.query<HealthAliveApiResponse, HealthAliveApiArg>({
			query: () => ({ url: `/api/v1/health/alive` }),
		}),
		healthCheck: build.query<HealthCheckApiResponse, HealthCheckApiArg>({
			query: () => ({ url: `/api/v1/health/status` }),
		}),
		instructorGetProfile: build.query<
			InstructorGetProfileApiResponse,
			InstructorGetProfileApiArg
		>({
			query: () => ({ url: `/api/v1/instructor/me` }),
		}),
		instructorGetSectionList: build.query<
			InstructorGetSectionListApiResponse,
			InstructorGetSectionListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/instructor/me/sections`,
				params: {
					limit: queryArg.limit,
					offset: queryArg.offset,
					sectionId: queryArg.sectionId,
					search: queryArg.search,
					term: queryArg.term,
				},
			}),
		}),
		instructorGetSection: build.query<
			InstructorGetSectionApiResponse,
			InstructorGetSectionApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/instructor/me/sections/${queryArg.sectionId}`,
				params: {
					sortBy: queryArg.sortBy,
					sortDirection: queryArg.sortDirection,
					listingId: queryArg.listingId,
					studentId: queryArg.studentId,
					offset: queryArg.offset,
					search: queryArg.search,
					progress: queryArg.progress,
				},
			}),
		}),
		instructorGetProgressStatistics: build.query<
			InstructorGetProgressStatisticsApiResponse,
			InstructorGetProgressStatisticsApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/instructor/me/sections/${queryArg.sectionId}/game-listings/${queryArg.listingId}/progress-statistics`,
			}),
		}),
		instructorGetAcquisitionLinks: build.query<
			InstructorGetAcquisitionLinksApiResponse,
			InstructorGetAcquisitionLinksApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/instructor/me/sections/${queryArg.sectionId}/game-listings/${queryArg.listingId}/acquisition-links`,
			}),
		}),
		instructorEmailAcquisitionLink: build.mutation<
			InstructorEmailAcquisitionLinkApiResponse,
			InstructorEmailAcquisitionLinkApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/instructor/me/sections/${queryArg.sectionId}/game-listings/${queryArg.listingId}/acquisition-email`,
				method: "POST",
				body: queryArg.emailSectionAcquisitionLinkRequestDto,
			}),
		}),
		instructorCreateSectionInvite: build.mutation<
			InstructorCreateSectionInviteApiResponse,
			InstructorCreateSectionInviteApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/instructor/me/sections/${queryArg.sectionId}/game-listings/${queryArg.sectionGameListingId}/invite`,
				method: "POST",
			}),
		}),
		instructorCreateSectionGameGradingRule: build.mutation<
			InstructorCreateSectionGameGradingRuleApiResponse,
			InstructorCreateSectionGameGradingRuleApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/instructor/me/sections/${queryArg.sectionId}/game-listings/${queryArg.sectionGameListingId}/grading-rules`,
				method: "POST",
				body: queryArg.saveInstructorLevelGradingRuleRequestDto,
			}),
		}),
		instructorInvitationGetDetails: build.query<
			InstructorInvitationGetDetailsApiResponse,
			InstructorInvitationGetDetailsApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/instructor-invitation`,
				params: {
					token: queryArg.token,
				},
			}),
		}),
		instructorInvitationAccept: build.mutation<
			InstructorInvitationAcceptApiResponse,
			InstructorInvitationAcceptApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/instructor-invitation/accept`,
				method: "POST",
				body: queryArg.acceptInstructorInvitationRequestDto,
			}),
		}),
		publisherGetUsage: build.query<
			PublisherGetUsageApiResponse,
			PublisherGetUsageApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/publisher/me/usage`,
				params: {
					gameId: queryArg.gameId,
					from: queryArg["from"],
					interval: queryArg.interval,
					scope: queryArg.scope,
					to: queryArg.to,
				},
			}),
		}),
		publisherGetRevenue: build.query<
			PublisherGetRevenueApiResponse,
			PublisherGetRevenueApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/publisher/me/revenue`,
				params: {
					gameId: queryArg.gameId,
					from: queryArg["from"],
					interval: queryArg.interval,
					scope: queryArg.scope,
					to: queryArg.to,
				},
			}),
		}),
		gameDocumentsPublicResources: build.query<
			GameDocumentsPublicResourcesApiResponse,
			GameDocumentsPublicResourcesApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/catalog/game/${queryArg.slug}/resources`,
				params: {
					versionId: queryArg.versionId,
				},
			}),
		}),
		gameDocumentsLicenseDocuments: build.query<
			GameDocumentsLicenseDocumentsApiResponse,
			GameDocumentsLicenseDocumentsApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/user/me/library/${queryArg.licenseId}/documents`,
			}),
		}),
		gameDocumentsAcceptAgreement: build.mutation<
			GameDocumentsAcceptAgreementApiResponse,
			GameDocumentsAcceptAgreementApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/user/me/library/${queryArg.licenseId}/agreement`,
				method: "POST",
				body: queryArg.acceptAgreementDto,
			}),
		}),
		gameDocumentsInstructorResources: build.query<
			GameDocumentsInstructorResourcesApiResponse,
			GameDocumentsInstructorResourcesApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/instructor/listings/${queryArg.listingId}/resources`,
			}),
		}),
		userGetLibrary: build.query<
			UserGetLibraryApiResponse,
			UserGetLibraryApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/user/me/library`,
				params: {
					limit: queryArg.limit,
					offset: queryArg.offset,
					scope: queryArg.scope,
					view: queryArg.view,
					institutionId: queryArg.institutionId,
				},
			}),
		}),
		userGetLibraryItem: build.query<
			UserGetLibraryItemApiResponse,
			UserGetLibraryItemApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/user/me/library/${queryArg.licenseId}`,
			}),
		}),
		userLaunchGame: build.mutation<
			UserLaunchGameApiResponse,
			UserLaunchGameApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/user/me/library/${queryArg.licenseId}/launch`,
				method: "POST",
			}),
		}),
		userGetOwnUser: build.query<
			UserGetOwnUserApiResponse,
			UserGetOwnUserApiArg
		>({
			query: () => ({ url: `/api/v1/user/me` }),
		}),
		userUpdateProfile: build.mutation<
			UserUpdateProfileApiResponse,
			UserUpdateProfileApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/user/me`,
				method: "PATCH",
				body: queryArg.updateProfileRequestDto,
			}),
		}),
		userGetCheckoutStatus: build.query<
			UserGetCheckoutStatusApiResponse,
			UserGetCheckoutStatusApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/user/me/checkout-status`,
				params: {
					checkoutSessionId: queryArg.checkoutSessionId,
				},
			}),
		}),
		userGetPaymentAttempts: build.query<
			UserGetPaymentAttemptsApiResponse,
			UserGetPaymentAttemptsApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/user/me/payment-attempts`,
				params: {
					limit: queryArg.limit,
					offset: queryArg.offset,
					scope: queryArg.scope,
					attemptId: queryArg.attemptId,
				},
			}),
		}),
		userRevalidatePaymentAttempt: build.mutation<
			UserRevalidatePaymentAttemptApiResponse,
			UserRevalidatePaymentAttemptApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/user/me/payment-attempts/${queryArg.id}/revalidate`,
				method: "POST",
			}),
		}),
		userChangePassword: build.mutation<
			UserChangePasswordApiResponse,
			UserChangePasswordApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/user/me/password`,
				method: "PUT",
				body: queryArg.changePasswordRequestDto,
			}),
		}),
		userSupportGetTicketList: build.query<
			UserSupportGetTicketListApiResponse,
			UserSupportGetTicketListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/user/me/support-tickets`,
				params: {
					limit: queryArg.limit,
					offset: queryArg.offset,
				},
			}),
		}),
		userSupportCreateTicket: build.mutation<
			UserSupportCreateTicketApiResponse,
			UserSupportCreateTicketApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/user/me/support-tickets`,
				method: "POST",
				body: queryArg.createSupportTicketRequestDto,
			}),
		}),
		userSupportGetTicket: build.query<
			UserSupportGetTicketApiResponse,
			UserSupportGetTicketApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/user/me/support-tickets/${queryArg.ticketId}`,
			}),
		}),
		userSupportAddMessage: build.mutation<
			UserSupportAddMessageApiResponse,
			UserSupportAddMessageApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/user/me/support-tickets/${queryArg.ticketId}/messages`,
				method: "POST",
				body: queryArg.createSupportTicketMessageRequestDto,
			}),
		}),
	}),
	overrideExisting: false,
});
export { injectedRtkApi as generatedApi };
export type AdminGetSessionApiResponse = /** status 200  */ UserResponseDto;
export type AdminGetSessionApiArg = void;
export type AdminGetUserListApiResponse =
/** status 200  */ GetAdminUserListResponseDto;
export type AdminGetUserListApiArg = {
	sort?:
    | "name-asc"
    | "name-desc"
    | "email-asc"
    | "email-desc"
    | "status-asc"
    | "status-desc"
    | "created-asc"
    | "created-desc";
	status?: UserStatus;
	limit?: number;
	offset?: number;
	q?: string;
	id?: string[];
};
export type AdminGetUserApiResponse =
/** status 200  */ AdminUserListItemResponseDto;
export type AdminGetUserApiArg = {
	id: string;
};
export type AdminGetAcquisitionListApiResponse =
/** status 200  */ GetAdminAcquisitionListResponseDto;
export type AdminGetAcquisitionListApiArg = {
	sort?:
    | "recorded-asc"
    | "recorded-desc"
    | "game-asc"
    | "game-desc"
    | "amount-asc"
    | "amount-desc"
    | "method-asc"
    | "method-desc";
	mechanism?: GameAcquisitionMechanism;
	userId?: string;
	gameId?: string;
	limit?: number;
	offset?: number;
	q?: string;
	id?: string[];
};
export type AdminGetAcquisitionReportApiResponse =
/** status 200  */ GetAdminAcquisitionReportResponseDto;
export type AdminGetAcquisitionReportApiArg = {
	from?: string;
	to?: string;
};
export type AdminGetAcquisitionApiResponse =
/** status 200  */ GetAdminAcquisitionDetailResponseDto;
export type AdminGetAcquisitionApiArg = {
	id: string;
};
export type AdminGetPaymentAttemptListApiResponse =
/** status 200  */ GetAdminPaymentAttemptListResponseDto;
export type AdminGetPaymentAttemptListApiArg = {
	sort?:
    | "recorded-asc"
    | "recorded-desc"
    | "game-asc"
    | "game-desc"
    | "amount-asc"
    | "amount-desc"
    | "status-asc"
    | "status-desc";
	status?: GamePaymentAttemptStatus;
	limit?: number;
	offset?: number;
	q?: string;
	id?: string[];
};
export type AdminBillingGetPaymentAttemptApiResponse =
/** status 200  */ AdminPaymentAttemptDetailResponseDto;
export type AdminBillingGetPaymentAttemptApiArg = {
	id: string;
};
export type AdminGetLicenseListApiResponse =
/** status 200  */ GetAdminLicenseListResponseDto;
export type AdminGetLicenseListApiArg = {
	sort?:
    | "recorded-asc"
    | "recorded-desc"
    | "game-asc"
    | "game-desc"
    | "start-asc"
    | "start-desc"
    | "end-asc"
    | "end-desc";
	status?: "active" | "scheduled" | "expired";
	limit?: number;
	offset?: number;
	q?: string;
	id?: string[];
};
export type AdminGetAcquisitionCodeListApiResponse =
/** status 200  */ GetAdminAcquisitionCodeListResponseDto;
export type AdminGetAcquisitionCodeListApiArg = {
	sort?:
    | "suffix-asc"
    | "suffix-desc"
    | "status-asc"
    | "status-desc"
    | "issued-asc"
    | "issued-desc"
    | "expiry-asc"
    | "expiry-desc"
    | "redeemed-asc"
    | "redeemed-desc";
	institutionId?: string;
	status?: "active" | "expired" | "revoked" | "used";
	limit?: number;
	offset?: number;
	q?: string;
	id?: string[];
};
export type AdminGetAcquisitionCodeApiResponse =
/** status 200  */ AdminAcquisitionCodeListItemResponseDto;
export type AdminGetAcquisitionCodeApiArg = {
	id: string;
	redemptionOffset?: Object;
	eventOffset?: Object;
};
export type AdminCreateAcquisitionCodesApiResponse =
/** status 201  */ CreateAdminAcquisitionCodesResponseDto;
export type AdminCreateAcquisitionCodesApiArg = {
	createAdminAcquisitionCodesRequestDto: CreateAdminAcquisitionCodesRequestDto;
};
export type AdminRevokeAcquisitionCodeApiResponse = unknown;
export type AdminRevokeAcquisitionCodeApiArg = {
	id: string;
	revokeAdminAcquisitionCodeRequestDto: RevokeAdminAcquisitionCodeRequestDto;
};
export type AdminGetPublisherListApiResponse =
/** status 200  */ GetAdminPublisherListResponseDto;
export type AdminGetPublisherListApiArg = {
	sort?: "name-asc" | "name-desc";
	limit?: number;
	offset?: number;
	q?: string;
	id?: string[];
};
export type AdminCreatePublisherApiResponse =
/** status 201  */ GetAdminPublisherResponseDto;
export type AdminCreatePublisherApiArg = {
	createAdminPublisherRequestDto: CreateAdminPublisherRequestDto;
};
export type AdminUpdatePublisherApiResponse =
/** status 200  */ GetAdminPublisherResponseDto;
export type AdminUpdatePublisherApiArg = {
	id: string;
	updateAdminPublisherRequestDto: UpdateAdminPublisherRequestDto;
};
export type AdminGetPublisherByIdApiResponse =
/** status 200  */ GetAdminPublisherResponseDto;
export type AdminGetPublisherByIdApiArg = {
	id: string;
};
export type AdminCatalogGetGameVersionOptionsApiResponse =
/** status 200  */ GetAdminGameVersionOptionsResponseDto;
export type AdminCatalogGetGameVersionOptionsApiArg = {
	limit?: number;
	offset?: number;
	q?: string;
	id?: string[];
};
export type AdminGetGameListApiResponse =
/** status 200  */ GetAdminGameListResponseDto;
export type AdminGetGameListApiArg = {
	sort?:
    | "name-asc"
    | "name-desc"
    | "publisher-asc"
    | "publisher-desc"
    | "publication-asc"
    | "publication-desc";
	publisherId?: string;
	publication?: "published" | "unpublished" | "scheduled";
	limit?: number;
	offset?: number;
	q?: string;
	id?: string[];
};
export type AdminCreateGameApiResponse =
/** status 201  */ GetAdminGameResponseDto;
export type AdminCreateGameApiArg = {
	createAdminGameRequestDto: CreateAdminGameRequestDto;
};
export type AdminUpdateGameApiResponse =
/** status 200  */ GetAdminGameResponseDto;
export type AdminUpdateGameApiArg = {
	id: string;
	updateAdminGameRequestDto: UpdateAdminGameRequestDto;
};
export type AdminGetGameByIdApiResponse =
/** status 200  */ GetAdminGameResponseDto;
export type AdminGetGameByIdApiArg = {
	id: string;
};
export type AdminCreateGameVersionApiResponse =
/** status 201  */ GetAdminGameResponseDto;
export type AdminCreateGameVersionApiArg = {
	id: string;
	createAdminGameVersionRequestDto: CreateAdminGameVersionRequestDto;
};
export type AdminUpdateGameVersionApiResponse =
/** status 200  */ GetAdminGameResponseDto;
export type AdminUpdateGameVersionApiArg = {
	id: string;
	versionId: string;
	updateAdminGameVersionRequestDto: UpdateAdminGameVersionRequestDto;
};
export type AdminCreatePublicGameListingApiResponse =
/** status 201  */ GetAdminGameResponseDto;
export type AdminCreatePublicGameListingApiArg = {
	id: string;
	createAdminPublicGameListingRequestDto: CreateAdminPublicGameListingRequestDto;
};
export type AdminUpdatePublicGameListingApiResponse =
/** status 200  */ GetAdminGameResponseDto;
export type AdminUpdatePublicGameListingApiArg = {
	id: string;
	listingId: string;
	updateAdminPublicGameListingRequestDto: UpdateAdminPublicGameListingRequestDto;
};
export type AdminGetGameListingListApiResponse =
/** status 200  */ GetAdminGameListingListResponseDto;
export type AdminGetGameListingListApiArg = {
	sort?:
    | "game-asc"
    | "game-desc"
    | "publication-asc"
    | "publication-desc"
    | "start-asc"
    | "start-desc"
    | "end-asc"
    | "end-desc";
	type: "public" | "section";
	state?: "draft" | "scheduled" | "active" | "expiring" | "expired";
	openWindow?: "1";
	availability?: "draft" | "scheduled" | "live" | "closed" | "blocked";
	limit?: number;
	offset?: number;
	q?: string;
	id?: string[];
};
export type AdminGetTaxonomyTermListApiResponse =
/** status 200  */ GetAdminTaxonomyTermListResponseDto;
export type AdminGetTaxonomyTermListApiArg = {
	sort?: "name-asc" | "name-desc" | "type-asc" | "type-desc";
	type?: TaxonomyType;
	limit?: number;
	offset?: number;
	q?: string;
	id?: string[];
};
export type AdminCreateTaxonomyTermApiResponse =
/** status 201  */ AdminTaxonomyTermResponseDto;
export type AdminCreateTaxonomyTermApiArg = {
	createAdminTaxonomyTermRequestDto: CreateAdminTaxonomyTermRequestDto;
};
export type AdminGetTaxonomyUsageApiResponse = unknown;
export type AdminGetTaxonomyUsageApiArg = {
	pathId: string;
	limit?: number;
	offset?: number;
	q?: string;
	queryId?: string[];
};
export type AdminUpdateTaxonomyTermApiResponse =
/** status 200  */ AdminTaxonomyTermResponseDto;
export type AdminUpdateTaxonomyTermApiArg = {
	id: string;
	updateAdminTaxonomyTermRequestDto: UpdateAdminTaxonomyTermRequestDto;
};
export type AdminGetInstitutionListApiResponse =
/** status 200  */ GetInstitutionListResponseDto;
export type AdminGetInstitutionListApiArg = {
	status?: EducationCatalogStatus;
	sort?:
    | "status-asc"
    | "status-desc"
    | "name-asc"
    | "name-desc"
    | "created-desc"
    | "created-asc";
	limit?: number;
	offset?: number;
	q?: string;
	id?: string[];
};
export type AdminCreateInstitutionApiResponse =
/** status 201  */ GetInstitutionResponseDto;
export type AdminCreateInstitutionApiArg = {
	createAdminInstitutionRequestDto: CreateAdminInstitutionRequestDto;
};
export type AdminGetInstitutionByIdApiResponse =
/** status 200  */ GetInstitutionResponseDto;
export type AdminGetInstitutionByIdApiArg = {
	id: string;
};
export type AdminUpdateInstitutionApiResponse =
/** status 200  */ GetInstitutionResponseDto;
export type AdminUpdateInstitutionApiArg = {
	id: string;
	updateAdminInstitutionRequestDto: UpdateAdminInstitutionRequestDto;
};
export type AdminGetSectionListApiResponse =
/** status 200  */ GetAdminSectionListResponseDto;
export type AdminGetSectionListApiArg = {
	institutionId?: string;
	courseId?: string;
	taxonomyTermId?: string;
	status?: EducationCatalogStatus;
	sort?:
    "name-asc" | "name-desc" | "code-asc" | "code-desc" | "institution-asc";
	limit?: number;
	offset?: number;
	q?: string;
	id?: string[];
};
export type AdminCreateSectionApiResponse =
/** status 201  */ GetSectionResponseDto;
export type AdminCreateSectionApiArg = {
	createAdminSectionRequestDto: CreateAdminSectionRequestDto;
};
export type AdminEducationGetSectionRosterApiResponse =
/** status 200  */ AdminSectionRosterResponseDto;
export type AdminEducationGetSectionRosterApiArg = {
	id: string;
};
export type AdminGetSectionByIdApiResponse =
/** status 200  */ GetSectionResponseDto;
export type AdminGetSectionByIdApiArg = {
	id: string;
};
export type AdminUpdateSectionApiResponse =
/** status 200  */ GetSectionResponseDto;
export type AdminUpdateSectionApiArg = {
	id: string;
	updateAdminSectionRequestDto: UpdateAdminSectionRequestDto;
};
export type AdminCreateSectionGameListingApiResponse =
/** status 201  */ GetAdminSectionGameListingResponseDto;
export type AdminCreateSectionGameListingApiArg = {
	createAdminSectionGameListingRequestDto: CreateAdminSectionGameListingRequestDto;
};
export type AdminGetSectionGameListingListApiResponse =
/** status 200  */ GetAdminSectionGameListingListResponseDto;
export type AdminGetSectionGameListingListApiArg = {
	institutionId?: string;
	sectionId?: string;
	courseId?: string;
	gameId?: string;
	gameVersionId?: string;
	designatedPayor?: "student" | "institution";
	availability?: "draft" | "scheduled" | "live" | "closed" | "blocked";
	pricing?: "complete" | "missing";
	state?: "draft" | "scheduled" | "active" | "expiring" | "expired";
	sort?:
    | "start-desc"
    | "start-asc"
    | "end-asc"
    | "end-desc"
    | "game-asc"
    | "game-desc"
    | "institution-asc"
    | "section-asc"
    | "section-desc"
    | "institution-desc"
    | "price-asc"
    | "price-desc";
	openWindow?: "1";
	limit?: number;
	offset?: number;
	q?: string;
	id?: string[];
};
export type AdminGetSectionGameListingByIdApiResponse =
/** status 200  */ GetAdminSectionGameListingDetailResponseDto;
export type AdminGetSectionGameListingByIdApiArg = {
	id: string;
	includeRelated?: string;
};
export type AdminUpdateSectionGameListingApiResponse =
/** status 200  */ GetAdminSectionGameListingResponseDto;
export type AdminUpdateSectionGameListingApiArg = {
	id: string;
	updateAdminSectionGameListingRequestDto: UpdateAdminSectionGameListingRequestDto;
};
export type AdminEducationGetSectionGameLicensePageApiResponse = unknown;
export type AdminEducationGetSectionGameLicensePageApiArg = {
	pathId: string;
	limit?: number;
	offset?: number;
	q?: string;
	queryId?: string[];
};
export type AdminEducationExtendSectionGameLicensesApiResponse = unknown;
export type AdminEducationExtendSectionGameLicensesApiArg = {
	id: string;
	extendSectionGameLicensesRequestDto: ExtendSectionGameLicensesRequestDto;
};
export type AdminEducationGetSectionGameCodePageApiResponse = unknown;
export type AdminEducationGetSectionGameCodePageApiArg = {
	pathId: string;
	limit?: number;
	offset?: number;
	q?: string;
	queryId?: string[];
};
export type AdminGetInstructorListApiResponse =
/** status 200  */ GetAdminInstructorListResponseDto;
export type AdminGetInstructorListApiArg = {
	sort?: "name-asc" | "name-desc" | "account-asc" | "account-desc";
	institutionId?: string;
	limit?: number;
	offset?: number;
	q?: string;
	id?: string[];
};
export type AdminCreateInstructorApiResponse =
/** status 201  */ GetAdminInstructorResponseDto;
export type AdminCreateInstructorApiArg = {
	createAdminInstructorRequestDto: CreateAdminInstructorRequestDto;
};
export type AdminGetInstructorByIdApiResponse =
/** status 200  */ GetAdminInstructorResponseDto;
export type AdminGetInstructorByIdApiArg = {
	id: string;
};
export type AdminUpdateInstructorApiResponse =
/** status 200  */ GetAdminInstructorResponseDto;
export type AdminUpdateInstructorApiArg = {
	id: string;
	updateAdminInstructorRequestDto: UpdateAdminInstructorRequestDto;
};
export type AdminGetCourseListApiResponse =
/** status 200  */ GetCourseListResponseDto;
export type AdminGetCourseListApiArg = {
	institutionId?: string;
	status?: EducationCatalogStatus;
	sort?:
    "name-asc" | "name-desc" | "code-asc" | "code-desc" | "institution-asc";
	limit?: number;
	offset?: number;
	q?: string;
	id?: string[];
};
export type AdminCreateCourseApiResponse =
/** status 201  */ GetCourseResponseDto;
export type AdminCreateCourseApiArg = {
	createAdminCourseRequestDto: CreateAdminCourseRequestDto;
};
export type AdminGetCourseByIdApiResponse =
/** status 200  */ GetCourseResponseDto;
export type AdminGetCourseByIdApiArg = {
	id: string;
};
export type AdminUpdateCourseApiResponse =
/** status 200  */ GetCourseResponseDto;
export type AdminUpdateCourseApiArg = {
	id: string;
	updateAdminCourseRequestDto: UpdateAdminCourseRequestDto;
};
export type AdminGameDocumentsResourcesApiResponse = unknown;
export type AdminGameDocumentsResourcesApiArg = {
	gameId: string;
};
export type AdminGameDocumentsCreateResourceApiResponse = unknown;
export type AdminGameDocumentsCreateResourceApiArg = {
	gameId: string;
	resourceRequestDto: ResourceRequestDto;
};
export type AdminGameDocumentsUpdateResourceApiResponse = unknown;
export type AdminGameDocumentsUpdateResourceApiArg = {
	gameId: string;
	id: string;
	resourceRequestDto: ResourceRequestDto;
};
export type AdminGameDocumentsAgreementsApiResponse = unknown;
export type AdminGameDocumentsAgreementsApiArg = {
	publisherId: string;
};
export type AdminGameDocumentsCreateAgreementApiResponse = unknown;
export type AdminGameDocumentsCreateAgreementApiArg = {
	publisherId: string;
	agreementRequestDto: AgreementRequestDto;
};
export type AdminGameDocumentsUpdateAgreementApiResponse = unknown;
export type AdminGameDocumentsUpdateAgreementApiArg = {
	publisherId: string;
	id: string;
	agreementRequestDto: AgreementRequestDto;
};
export type AdminGameDocumentsAgreementApiResponse = unknown;
export type AdminGameDocumentsAgreementApiArg = {
	gameId: string;
	versionId: string;
};
export type AdminGameDocumentsAssignAgreementApiResponse = unknown;
export type AdminGameDocumentsAssignAgreementApiArg = {
	gameId: string;
	versionId: string;
	agreementAssignmentDto: AgreementAssignmentDto;
};
export type AdminInstructorAccountCreateInvitationApiResponse =
/** status 201  */ CreateAdminInstructorInvitationResponseDto;
export type AdminInstructorAccountCreateInvitationApiArg = {
	instructorId: string;
	linkAdminInstructorAccountRequestDto: LinkAdminInstructorAccountRequestDto;
};
export type AdminInstructorAccountLinkAccountApiResponse =
/** status 201  */ GetAdminInstructorResponseDto;
export type AdminInstructorAccountLinkAccountApiArg = {
	instructorId: string;
	linkAdminInstructorAccountRequestDto: LinkAdminInstructorAccountRequestDto;
};
export type AdminPublisherMemberLinkMemberApiResponse =
/** status 201  */ LinkAdminPublisherMemberResponseDto;
export type AdminPublisherMemberLinkMemberApiArg = {
	publisherId: string;
	linkAdminPublisherMemberRequestDto: LinkAdminPublisherMemberRequestDto;
};
export type AdminSupportGetTicketListApiResponse =
/** status 200  */ SupportTicketListResponseDto;
export type AdminSupportGetTicketListApiArg = {
	sort?:
    | "activity-asc"
    | "activity-desc"
    | "urgency-asc"
    | "urgency-desc"
    | "status-asc"
    | "status-desc";
	queue?: "needs-reply" | "urgent";
	q?: string;
	category?: SupportTicketCategory;
	status?: SupportTicketStatus;
	urgency?: SupportTicketUrgency;
	limit?: number;
	offset?: number;
};
export type AdminSupportGetTicketApiResponse =
/** status 200  */ SupportTicketDetailResponseDto;
export type AdminSupportGetTicketApiArg = {
	ticketId: string;
};
export type AdminSupportAddMessageApiResponse =
/** status 201  */ SupportTicketDetailResponseDto;
export type AdminSupportAddMessageApiArg = {
	ticketId: string;
	createAdminSupportTicketMessageRequestDto: CreateAdminSupportTicketMessageRequestDto;
};
export type AdminSupportUpdateStatusApiResponse =
/** status 200  */ SupportTicketDetailResponseDto;
export type AdminSupportUpdateStatusApiArg = {
	ticketId: string;
	updateSupportTicketStatusRequestDto: UpdateSupportTicketStatusRequestDto;
};
export type AdminSupportUpdateUrgencyApiResponse =
/** status 200  */ SupportTicketDetailResponseDto;
export type AdminSupportUpdateUrgencyApiArg = {
	ticketId: string;
	updateSupportTicketUrgencyRequestDto: UpdateSupportTicketUrgencyRequestDto;
};
export type AuthGetSessionApiResponse =
/** status 200  */ SessionUserResponseDto;
export type AuthGetSessionApiArg = void;
export type AuthRegisterApiResponse = /** status 201  */ MessageResponseDto;
export type AuthRegisterApiArg = {
	registerRequestDto: RegisterRequestDto;
};
export type AuthLoginApiResponse = /** status 200  */ SessionUserResponseDto;
export type AuthLoginApiArg = {
	loginRequestDto: LoginRequestDto;
};
export type AuthLogoutApiResponse = /** status 200  */ MessageResponseDto;
export type AuthLogoutApiArg = void;
export type AuthResendVerificationApiResponse =
/** status 200  */ MessageResponseDto;
export type AuthResendVerificationApiArg = {
	emailRequestDto: EmailRequestDto;
};
export type AuthConfirmEmailApiResponse =
/** status 200  */ SessionUserResponseDto;
export type AuthConfirmEmailApiArg = {
	tokenRequestDto: TokenRequestDto;
};
export type AuthRequestPasswordResetApiResponse =
/** status 200  */ MessageResponseDto;
export type AuthRequestPasswordResetApiArg = {
	emailRequestDto: EmailRequestDto;
};
export type AuthResetPasswordApiResponse =
/** status 200  */ MessageResponseDto;
export type AuthResetPasswordApiArg = {
	resetPasswordRequestDto: ResetPasswordRequestDto;
};
export type GameAcquireGameApiResponse =
/** status 200  */ GameCheckoutResponseDto;
export type GameAcquireGameApiArg = {
	gameAcquisitionRequestDto: GameAcquisitionRequestDto;
};
export type GameGetGameListApiResponse =
/** status 200  */ GetGameListResponseDto;
export type GameGetGameListApiArg = {
	limit?: number;
	offset?: number;
	q?: string;
	id?: string[];
};
export type GameGetFeaturedGameListApiResponse =
/** status 200  */ GetGameListResponseDto;
export type GameGetFeaturedGameListApiArg = void;
export type GameGetGameApiResponse = /** status 200  */ GetGameResponseDto;
export type GameGetGameApiArg = {
	slug: string;
};
export type InstitutionGetInstitutionListApiResponse =
/** status 200  */ GetInstitutionListResponseDto;
export type InstitutionGetInstitutionListApiArg = {
	status?: EducationCatalogStatus;
	limit?: number;
	offset?: number;
	q?: string;
	id?: string[];
};
export type InstitutionGetInstitutionBySlugApiResponse =
/** status 200  */ GetInstitutionResponseDto;
export type InstitutionGetInstitutionBySlugApiArg = {
	slug: string;
};
export type InstitutionGetInstitutionByIdApiResponse =
/** status 200  */ GetInstitutionResponseDto;
export type InstitutionGetInstitutionByIdApiArg = {
	id: string;
};
export type CourseGetCourseListApiResponse =
/** status 200  */ GetCourseListResponseDto;
export type CourseGetCourseListApiArg = {
	institutionId?: string;
	status?: EducationCatalogStatus;
	limit?: number;
	offset?: number;
	q?: string;
	id?: string[];
};
export type CourseGetCourseBySlugApiResponse =
/** status 200  */ GetCourseResponseDto;
export type CourseGetCourseBySlugApiArg = {
	slug: string;
};
export type CourseGetCourseByIdApiResponse =
/** status 200  */ GetCourseResponseDto;
export type CourseGetCourseByIdApiArg = {
	id: string;
};
export type SectionFindSectionsApiResponse =
/** status 200  */ GetSectionFinderListResponseDto;
export type SectionFindSectionsApiArg = {
	availability?: "available" | "closed";
	institutionId?: string;
	q?: string;
	limit?: number;
	offset?: number;
};
export type SectionGetSectionListApiResponse =
/** status 200  */ GetSectionListResponseDto;
export type SectionGetSectionListApiArg = {
	institutionId?: string;
	courseId?: string;
	taxonomyTermId?: string;
	status?: EducationCatalogStatus;
	limit?: number;
	offset?: number;
	q?: string;
	id?: string[];
};
export type SectionGetSectionBySlugApiResponse =
/** status 200  */ GetSectionResponseDto;
export type SectionGetSectionBySlugApiArg = {
	slug: string;
};
export type SectionGetSectionByIdApiResponse =
/** status 200  */ GetSectionResponseDto;
export type SectionGetSectionByIdApiArg = {
	id: string;
};
export type SectionGameListingRedeemAcquisitionCodeApiResponse =
/** status 200  */ RedeemAcquisitionCodeResponseDto;
export type SectionGameListingRedeemAcquisitionCodeApiArg = {
	id: string;
	redeemAcquisitionCodeRequestDto: RedeemAcquisitionCodeRequestDto;
};
export type SectionGameListingGetPreviousInviteApiResponse =
/** status 200  */ GetSectionGameListingResponseDto;
export type SectionGameListingGetPreviousInviteApiArg = {
	id: string;
	redeemAcquisitionCodeRequestDto: RedeemAcquisitionCodeRequestDto;
};
export type SectionGameListingAcquireSectionGameListingApiResponse =
/** status 200  */ GameCheckoutResponseDto;
export type SectionGameListingAcquireSectionGameListingApiArg = {
	id: string;
};
export type SectionGameListingGetSectionGameListingListApiResponse =
/** status 200  */ GetSectionGameListingListResponseDto;
export type SectionGameListingGetSectionGameListingListApiArg = {
	institutionId?: string;
	sectionId?: string;
	gameId?: string;
	taxonomyTermId?: string;
	limit?: number;
	offset?: number;
	q?: string;
	id?: string[];
};
export type SectionGameListingGetSectionGameListingByIdApiResponse =
/** status 200  */ GetSectionGameListingResponseDto;
export type SectionGameListingGetSectionGameListingByIdApiArg = {
	id: string;
};
export type StripeWebhookProcessWebhookApiResponse = unknown;
export type StripeWebhookProcessWebhookApiArg = {
	"stripe-signature": string;
};
export type HealthAliveApiResponse = unknown;
export type HealthAliveApiArg = void;
export type HealthCheckApiResponse =
/** status 200 The Health Check is successful */ {
		status?: "ok" | "degraded";
		info?: {
			[key: string]: {
				status: "up" | "degraded" | "down";
				/** Time the health indicator took to respond, in ms */
				responseTime?: number;
				[key: string]: any;
			};
		} | null;
		error?: {
			[key: string]: {
				status: "up" | "degraded" | "down";
				/** Time the health indicator took to respond, in ms */
				responseTime?: number;
				[key: string]: any;
			};
		} | null;
		details?: {
			[key: string]: {
				status: "up" | "degraded" | "down";
				/** Time the health indicator took to respond, in ms */
				responseTime?: number;
				[key: string]: any;
			};
		};
	};
export type HealthCheckApiArg = void;
export type InstructorGetProfileApiResponse =
/** status 200  */ InstructorProfileResponseDto;
export type InstructorGetProfileApiArg = void;
export type InstructorGetSectionListApiResponse =
/** status 200  */ InstructorSectionListResponseDto;
export type InstructorGetSectionListApiArg = {
	/** Omit both parameters to request the full list. */
	limit?: number;
	offset?: number;
	sectionId?: string;
	search?: string;
	term?: "all" | "current" | "upcoming" | "previous";
};
export type InstructorGetSectionApiResponse =
/** status 200  */ InstructorSectionResponseDto;
export type InstructorGetSectionApiArg = {
	sectionId: string;
	sortBy?: "student" | "progress" | "lastReport";
	sortDirection?: "asc" | "desc";
	listingId?: string;
	studentId?: string;
	offset?: number;
	search?: string;
	progress?:
    | "all"
    | "unreported"
    | "incomplete"
    | "complete"
    | "unknown"
    | "incompatible";
};
export type InstructorGetProgressStatisticsApiResponse = unknown;
export type InstructorGetProgressStatisticsApiArg = {
	sectionId: string;
	listingId: string;
};
export type InstructorGetAcquisitionLinksApiResponse = unknown;
export type InstructorGetAcquisitionLinksApiArg = {
	sectionId: string;
	listingId: string;
};
export type InstructorEmailAcquisitionLinkApiResponse = unknown;
export type InstructorEmailAcquisitionLinkApiArg = {
	sectionId: string;
	listingId: string;
	emailSectionAcquisitionLinkRequestDto: EmailSectionAcquisitionLinkRequestDto;
};
export type InstructorCreateSectionInviteApiResponse =
/** status 201  */ InstructorSectionInviteResponseDto;
export type InstructorCreateSectionInviteApiArg = {
	sectionId: string;
	sectionGameListingId: string;
};
export type InstructorCreateSectionGameGradingRuleApiResponse =
/** status 201  */ InstructorSectionGameGradingRuleResponseDto;
export type InstructorCreateSectionGameGradingRuleApiArg = {
	sectionId: string;
	sectionGameListingId: string;
	saveInstructorLevelGradingRuleRequestDto: SaveInstructorLevelGradingRuleRequestDto;
};
export type InstructorInvitationGetDetailsApiResponse =
/** status 200  */ InstructorInvitationResponseDto;
export type InstructorInvitationGetDetailsApiArg = {
	token: string;
};
export type InstructorInvitationAcceptApiResponse =
/** status 201  */ AcceptInstructorInvitationResponseDto;
export type InstructorInvitationAcceptApiArg = {
	acceptInstructorInvitationRequestDto: AcceptInstructorInvitationRequestDto;
};
export type PublisherGetUsageApiResponse =
/** status 200  */ PublisherUsageReportResponseDto;
export type PublisherGetUsageApiArg = {
	gameId?: string;
	from?: string;
	interval?: "day" | "week" | "month" | "year";
	scope?: "section";
	to?: string;
};
export type PublisherGetRevenueApiResponse =
/** status 200  */ PublisherRevenueReportResponseDto;
export type PublisherGetRevenueApiArg = {
	gameId?: string;
	from?: string;
	interval?: "day" | "week" | "month" | "year";
	scope?: "section";
	to?: string;
};
export type GameDocumentsPublicResourcesApiResponse = unknown;
export type GameDocumentsPublicResourcesApiArg = {
	slug: string;
	versionId?: string;
};
export type GameDocumentsLicenseDocumentsApiResponse = unknown;
export type GameDocumentsLicenseDocumentsApiArg = {
	licenseId: string;
};
export type GameDocumentsAcceptAgreementApiResponse = unknown;
export type GameDocumentsAcceptAgreementApiArg = {
	licenseId: string;
	acceptAgreementDto: AcceptAgreementDto;
};
export type GameDocumentsInstructorResourcesApiResponse = unknown;
export type GameDocumentsInstructorResourcesApiArg = {
	listingId: string;
};
export type UserGetLibraryApiResponse =
/** status 200  */ UserLibraryResponseDto;
export type UserGetLibraryApiArg = {
	/** Omit both parameters to request the full list. */
	limit?: number;
	offset?: number;
	scope?: "section";
	view?: "summary";
	institutionId?: string;
};
export type UserGetLibraryItemApiResponse =
/** status 200  */ UserLibraryResponseDto;
export type UserGetLibraryItemApiArg = {
	licenseId: string;
};
export type UserLaunchGameApiResponse =
/** status 201  */ GameLaunchResponseDto;
export type UserLaunchGameApiArg = {
	licenseId: string;
};
export type UserGetOwnUserApiResponse = /** status 200  */ UserResponseDto;
export type UserGetOwnUserApiArg = void;
export type UserUpdateProfileApiResponse = /** status 200  */ UserResponseDto;
export type UserUpdateProfileApiArg = {
	updateProfileRequestDto: UpdateProfileRequestDto;
};
export type UserGetCheckoutStatusApiResponse =
/** status 200  */ GameCheckoutStatusResponseDto;
export type UserGetCheckoutStatusApiArg = {
	checkoutSessionId: string;
};
export type UserGetPaymentAttemptsApiResponse =
/** status 200  */ UserPaymentAttemptListResponseDto;
export type UserGetPaymentAttemptsApiArg = {
	/** Omit both parameters to request the full list. */
	limit?: number;
	offset?: number;
	scope?: "section";
	attemptId?: string;
};
export type UserRevalidatePaymentAttemptApiResponse =
/** status 200  */ GameCheckoutStatusResponseDto;
export type UserRevalidatePaymentAttemptApiArg = {
	id: string;
};
export type UserChangePasswordApiResponse =
/** status 200  */ MessageResponseDto;
export type UserChangePasswordApiArg = {
	changePasswordRequestDto: ChangePasswordRequestDto;
};
export type UserSupportGetTicketListApiResponse =
/** status 200  */ SupportTicketListResponseDto;
export type UserSupportGetTicketListApiArg = {
	limit?: number;
	offset?: number;
};
export type UserSupportCreateTicketApiResponse =
/** status 201  */ SupportTicketDetailResponseDto;
export type UserSupportCreateTicketApiArg = {
	createSupportTicketRequestDto: CreateSupportTicketRequestDto;
};
export type UserSupportGetTicketApiResponse =
/** status 200  */ SupportTicketDetailResponseDto;
export type UserSupportGetTicketApiArg = {
	ticketId: string;
};
export type UserSupportAddMessageApiResponse =
/** status 201  */ SupportTicketDetailResponseDto;
export type UserSupportAddMessageApiArg = {
	ticketId: string;
	createSupportTicketMessageRequestDto: CreateSupportTicketMessageRequestDto;
};
export type UserResponseDto = {
	id: string;
	email: string;
	firstName?: string | null;
	lastName?: string | null;
};
export type UserStatus = "pending" | "active";
export type AdminUserListItemResponseDto = {
	id: string;
	email: string;
	firstName?: string;
	lastName?: string;
	status: UserStatus;
	createdAt?: string;
	isAdmin: boolean;
};
export type GetAdminUserListResponseDto = {
	userList: AdminUserListItemResponseDto[];
	totalItemCount: number;
};
export type GameAcquisitionMechanism =
  "user_paid" | "institution_funded" | "complimentary";
export type AdminAcquisitionListItemResponseDto = {
	id: string;
	userEmail: string;
	userName: string;
	gameTitle: string;
	price: object;
	mechanism: GameAcquisitionMechanism;
	createdAt?: string;
	licenseStartAt?: string;
	licenseEndAt?: string;
	publisherVersion?: string;
	sectionGameListingId?: string;
	sectionName?: string;
	institutionName?: string;
	launchBlocker?: string;
};
export type GetAdminAcquisitionListResponseDto = {
	acquisitionList: AdminAcquisitionListItemResponseDto[];
	totalItemCount: number;
};
export type InstitutionLicenseReportItemResponseDto = {
	/** Calculated institution package and additional license revenue in minor currency units. */
	institutionRevenueMinorUnitAmount: number;
	currency?: string;
	activeLicenseCount: number;
	sectionId: string;
	sectionName: string;
	codeIssuedCount: number;
	codeRedemptionCount: number;
	expiredLicenseCount: number;
	gameTitle: string;
	/** Number of licenses covered by the institution package. */
	includedLicenseQuantity?: number;
	institutionFundedLicenseCount: number;
	institutionId: string;
	institutionName: string;
	listingId: string;
	publisherName: string;
	publisherVersion: string;
	supportedUntil?: string;
	scheduledLicenseCount: number;
	uniqueCodeRedeemerCount: number;
	uniqueLicenseeCount: number;
};
export type PublisherAcquisitionReportItemResponseDto = {
	currency: string;
	gameId: string;
	gameTitle: string;
	institutionFundedLicenseCount: number;
	paidAcquisitionCount: number;
	/** Calculated institution package and additional license revenue in minor currency units. */
	institutionRevenueMinorUnitAmount: number;
	/** Captured paid amount in minor currency units. */
	paidSalesMinorUnitAmount: number;
	publisherId: string;
	publisherName: string;
};
export type GetAdminAcquisitionReportResponseDto = {
	institutionReportList: InstitutionLicenseReportItemResponseDto[];
	publisherReportList: PublisherAcquisitionReportItemResponseDto[];
};
export type AdminAcquisitionEventResponseDto = {
	id: string;
	eventType: string;
	actorType: string;
	actorName?: string;
	reason?: string;
	providerReference?: string;
	correlationId?: string;
	metadata?: {
		[key: string]: any;
	};
	createdAt: string;
};
export type GetAdminAcquisitionDetailResponseDto = {
	id: string;
	mechanism: "user_paid" | "institution_funded" | "complimentary";
	price: object;
	userName: string;
	userEmail: string;
	userId: string;
	sectionGameListingId?: string;
	gameId: string;
	publicListingId?: string;
	gameTitle: string;
	publisherVersion?: string;
	supportedUntil?: string;
	language?: string;
	courseType?: string;
	sectionName?: string;
	institutionName?: string;
	license: object;
	paymentAttempt?: object;
	codeRedemption?: object;
	createdAt?: string;
	eventList: AdminAcquisitionEventResponseDto[];
};
export type GamePaymentAttemptStatus =
  "pending" | "fulfilled" | "failed" | "reconciliation_required";
export type AdminPaymentAttemptListItemResponseDto = {
	id: string;
	userEmail: string;
	userName: string;
	gameTitle: string;
	acquisitionId?: string;
	price: object;
	status: GamePaymentAttemptStatus;
	licenseDurationDays?: number;
	licenseEndAt?: string;
	createdAt?: string;
	fulfilledAt?: string;
};
export type GetAdminPaymentAttemptListResponseDto = {
	paymentAttemptList: AdminPaymentAttemptListItemResponseDto[];
	totalItemCount: number;
};
export type AdminPaymentAttemptDetailResponseDto = {
	id: string;
	userEmail: string;
	userName: string;
	gameTitle: string;
	acquisitionId?: string;
	price: object;
	status: GamePaymentAttemptStatus;
	licenseDurationDays?: number;
	licenseEndAt?: string;
	createdAt?: string;
	fulfilledAt?: string;
	fulfillmentFailureMessage?: string;
	userId: string;
	sectionGameListingId?: string;
	publicListingId?: string;
	gameId?: string;
	stripeCheckoutSessionId?: string;
	stripePaymentIntentId?: string;
};
export type AdminLicenseListItemResponseDto = {
	id: string;
	userEmail: string;
	userName: string;
	gameTitle: string;
	startAt: string;
	endAt: string;
	status: "active" | "scheduled" | "expired";
	createdAt?: string;
};
export type GetAdminLicenseListResponseDto = {
	licenseList: AdminLicenseListItemResponseDto[];
	totalItemCount: number;
};
export type AdminAcquisitionCodeRedemptionResponseDto = {
	id: string;
	userName: string;
	userEmail: string;
	userId: string;
	redeemedAt?: string;
};
export type AdminAcquisitionCodeListItemResponseDto = {
	sectionGameListingId?: string;
	id: string;
	code: string;
	codeSuffix: string;
	fullCodeAvailable: boolean;
	isEmailInvitation: boolean;
	status: "active" | "expired" | "revoked" | "used";
	expiresAt: string;
	createdAt?: string;
	revokedAt?: string;
	sectionId?: string;
	sectionName?: string;
	institutionId?: string;
	institutionName?: string;
	gameTitle?: string;
	publisherVersion?: string;
	supportedUntil?: string;
	language?: string;
	courseType?: string;
	designatedPayor?: string;
	licenseDurationDays?: number;
	licenseEndAt?: string;
	price?: object;
	redemptionCount: number;
	eventCount: number;
	redemptionList: AdminAcquisitionCodeRedemptionResponseDto[];
	eventList: AdminAcquisitionEventResponseDto[];
};
export type GetAdminAcquisitionCodeListResponseDto = {
	acquisitionCodeList: AdminAcquisitionCodeListItemResponseDto[];
	totalItemCount: number;
};
export type Object = {};
export type CreateAdminAcquisitionCodesResponseDto = {
	codeList: string[];
};
export type CreateAdminAcquisitionCodesRequestDto = {
	sectionGameListingId: string;
	quantity: number;
	expiresAt: string;
};
export type RevokeAdminAcquisitionCodeRequestDto = {
	reason: string;
};
export type AdminPublisherListItemResponseDto = {
	id: string;
	name: string;
	slug: string;
	websiteUrl?: string;
};
export type GetAdminPublisherListResponseDto = {
	publisherList: AdminPublisherListItemResponseDto[];
	totalItemCount: number;
};
export type AdminPublisherGameVersionResponseDto = {
	id: string;
	publisherVersion: string;
	supportedUntil?: string;
	description?: string;
	runUrl?: string | null;
	publishedAt?: string;
};
export type AdminPublisherGameResponseDto = {
	id: string;
	title: string;
	slug: string;
	summary?: string;
	publishedAt?: string;
	gameVersionList: AdminPublisherGameVersionResponseDto[];
};
export type AdminPublisherMemberResponseDto = {
	id: string;
	email: string;
};
export type AdminPublisherResponseDto = {
	id: string;
	name: string;
	slug: string;
	websiteUrl?: string;
	gameList: AdminPublisherGameResponseDto[];
	memberList: AdminPublisherMemberResponseDto[];
};
export type GetAdminPublisherResponseDto = {
	publisher: AdminPublisherResponseDto;
};
export type CreateAdminPublisherRequestDto = {
	name: string;
	slug: string;
	websiteUrl?: string;
};
export type UpdateAdminPublisherRequestDto = {
	name?: string;
	slug?: string;
	websiteUrl?: string;
};
export type AdminGameCustomizationResponseDto = {
	id: string;
	createdAt: string;
	publishedAt?: string;
};
export type AdminGameVersionOptionResponseDto = {
	id: string;
	gameId: string;
	gameTitle: string;
	publisherVersion: string;
	supportedUntil?: string;
	customizationList: AdminGameCustomizationResponseDto[];
};
export type GetAdminGameVersionOptionsResponseDto = {
	optionList: AdminGameVersionOptionResponseDto[];
	totalItemCount: number;
};
export type AdminGamePublisherResponseDto = {
	id: string;
	name: string;
	slug: string;
};
export type AdminGameListItemResponseDto = {
	id: string;
	title: string;
	slug: string;
	publisher: AdminGamePublisherResponseDto;
	publishedAt?: string;
	featured?: boolean;
};
export type GetAdminGameListResponseDto = {
	gameList: AdminGameListItemResponseDto[];
	totalItemCount: number;
};
export type MoneyDto = {
	minorUnitAmount: number;
	currency: "USD";
};
export type AdminGamePublicListingPriceGroupResponseDto = {
	id: string;
	price: MoneyDto;
	languageList: string[];
};
export type AdminGamePublicListingResponseDto = {
	availability: object;
	editRevision: number;
	id: string;
	priceGroupList: AdminGamePublicListingPriceGroupResponseDto[];
	available: boolean;
	publishedAt?: string;
	startAt: string;
	endAt?: string;
};
export type AdminGameVersionResponseDto = {
	editRevision: number;
	id: string;
	publisherVersion: string;
	supportedUntil?: string;
	description?: string;
	runUrl?: string | null;
	progressStructure?: object;
	publishedAt?: string;
	publicListingList: AdminGamePublicListingResponseDto[];
	customizationList: AdminGameCustomizationResponseDto[];
};
export type AdminGameResponseDto = {
	id: string;
	title: string;
	slug: string;
	summary?: string;
	description?: string;
	publisher: AdminGamePublisherResponseDto;
	publishedAt?: string;
	featured?: boolean;
	versionList: AdminGameVersionResponseDto[];
};
export type GetAdminGameResponseDto = {
	game: AdminGameResponseDto;
};
export type CreateAdminGameRequestDto = {
	description?: string;
	featured?: boolean;
	publishedAt?: string;
	publisherId: string;
	slug: string;
	summary?: string;
	title: string;
};
export type UpdateAdminGameRequestDto = {
	description?: string;
	featured?: boolean;
	publishedAt?: string | null;
	slug?: string;
	summary?: string;
	title?: string;
};
export type AdminProgressEventMetricDto = {
	key: string;
	path: string;
	aggregate: "latest" | "maximum";
};
export type AdminProgressEventMappingDto = {
	eventType: string;
	eventSchemaVersion: number;
	sectionIndex: string;
	matchPath?: string;
	sectionPath?: string;
	matchValue?: string;
	complete?: boolean;
	metrics?: AdminProgressEventMetricDto[];
};
export type AdminGameProgressMetricDefinitionDto = {
	key: string;
	label: string;
	pointsPossible?: number;
};
export type AdminGameProgressSectionDefinitionDto = {
	sectionIndex: string;
	label: string;
	metricList: AdminGameProgressMetricDefinitionDto[];
};
export type AdminGameProgressStructureDto = {
	eventMappings?: AdminProgressEventMappingDto[];
	schemaVersion: number;
	sectionList: AdminGameProgressSectionDefinitionDto[];
};
export type CreateAdminGameVersionRequestDto = {
	publisherVersion: string;
	description?: string;
	runUrl?: string | null;
	progressStructure?: AdminGameProgressStructureDto;
	publishedAt?: string;
	supportedUntil?: string;
};
export type UpdateAdminGameVersionRequestDto = {
	expectedRevision?: number;
	eventMappings?: AdminProgressEventMappingDto[];
	publisherVersion?: string;
	description?: string;
	runUrl?: string | null;
	progressStructure?: AdminGameProgressStructureDto | null;
	publishedAt?: string | null;
	supportedUntil?: string | null;
};
export type AdminStudentGameListingPriceRequestDto = {
	minorUnitAmount: number;
	currency: "USD";
};
export type AdminGameListingPriceGroupRequestDto = {
	languageList: string[];
	price: AdminStudentGameListingPriceRequestDto;
};
export type CreateAdminPublicGameListingRequestDto = {
	gameVersionId: string;
	priceGroupList: AdminGameListingPriceGroupRequestDto[];
	available: boolean;
	startAt?: string;
	endAt?: string;
	publishedAt?: string;
};
export type UpdateAdminPublicGameListingRequestDto = {
	expectedRevision?: number;
	gameVersionId?: string;
	priceGroupList?: AdminGameListingPriceGroupRequestDto[];
	available?: boolean;
	startAt?: string;
	endAt?: string | null;
	publishedAt?: string | null;
};
export type AdminGameListingGameResponseDto = {
	id: string;
	title: string;
	slug: string;
};
export type AdminGameListingPublisherResponseDto = {
	id: string;
	name: string;
	slug: string;
};
export type AdminGameListingVersionResponseDto = {
	id: string;
	publisherVersion: string;
	supportedUntil?: string;
};
export type AdminGameListingPriceGroupResponseDto = {
	id: string;
	price: MoneyDto;
	languageList: string[];
};
export type SectionGameListingDesignatedPayor = "student" | "institution";
export type AdminGameListingListItemResponseDto = {
	availability: object;
	listingType: "public" | "section";
	id: string;
	price?: MoneyDto;
	game: AdminGameListingGameResponseDto;
	publisher: AdminGameListingPublisherResponseDto;
	gameVersion: AdminGameListingVersionResponseDto;
	priceGroupList?: AdminGameListingPriceGroupResponseDto[];
	language?: string;
	courseType?: string;
	available?: boolean;
	publishedAt?: string;
	designatedPayor?: SectionGameListingDesignatedPayor;
	includedLicenseQuantity?: number;
	licenseDurationDays?: number;
	licenseEndAt?: string;
	section?: object;
	startAt?: string;
	endAt?: string;
};
export type GetAdminGameListingListResponseDto = {
	listingList: AdminGameListingListItemResponseDto[];
	totalItemCount: number;
};
export type TaxonomyType = "category" | "genre" | "skill" | "subject" | "theme";
export type AdminTaxonomyTermListItemResponseDto = {
	id: string;
	type: TaxonomyType;
	label: string;
	slug: string;
};
export type GetAdminTaxonomyTermListResponseDto = {
	taxonomyTermList: AdminTaxonomyTermListItemResponseDto[];
	totalItemCount: number;
};
export type AdminTaxonomyTermResponseDto = {
	taxonomyTerm: AdminTaxonomyTermListItemResponseDto;
};
export type CreateAdminTaxonomyTermRequestDto = {
	label: string;
	slug: string;
	type: TaxonomyType;
};
export type UpdateAdminTaxonomyTermRequestDto = {
	label?: string;
	slug?: string;
	type?: TaxonomyType;
};
export type MediaResponseDto = {
	type: "image" | "video";
	src: string;
	alt: string;
};
export type EducationCatalogStatus = "active" | "inactive";
export type InstitutionResponseDto = {
	id: string;
	name: string;
	slug: string;
	cover?: MediaResponseDto;
	summary?: string;
	description?: string;
	websiteUrl?: string;
	status: EducationCatalogStatus;
};
export type GetInstitutionListResponseDto = {
	institutionList: InstitutionResponseDto[];
	totalItemCount: number;
};
export type GetInstitutionResponseDto = {
	institution: InstitutionResponseDto;
};
export type CreateAdminInstitutionRequestDto = {
	description?: string;
	name: string;
	slug: string;
	summary?: string;
	websiteUrl?: string;
};
export type UpdateAdminInstitutionRequestDto = {
	description?: string;
	name?: string;
	slug?: string;
	status?: EducationCatalogStatus;
	summary?: string;
	websiteUrl?: string;
};
export type SectionCourseResponseDto = {
	courseType: "standard" | "game-based";
	id: string;
	name: string;
	code: string;
	slug: string;
};
export type AdminSectionListItemResponseDto = {
	id: string;
	institution: InstitutionResponseDto;
	name: string;
	code: string;
	slug: string;
	language: string;
	courseList: SectionCourseResponseDto[];
	status: EducationCatalogStatus;
};
export type GetAdminSectionListResponseDto = {
	sectionList: AdminSectionListItemResponseDto[];
	totalItemCount: number;
};
export type SectionInstructorResponseDto = {
	id: string;
	name: string;
	slug: string;
};
export type SectionTaxonomyTermResponseDto = {
	id: string;
	type: TaxonomyType;
	label: string;
	slug: string;
};
export type SectionResponseDto = {
	id: string;
	institution: InstitutionResponseDto;
	name: string;
	code: string;
	slug: string;
	language: string;
	cover?: MediaResponseDto;
	summary?: string;
	description?: string;
	status: EducationCatalogStatus;
	courseList: SectionCourseResponseDto[];
	instructorList: SectionInstructorResponseDto[];
	taxonomyTermList: SectionTaxonomyTermResponseDto[];
};
export type GetSectionResponseDto = {
	section: SectionResponseDto;
};
export type CreateAdminSectionRequestDto = {
	code: string;
	courseIdList: string[];
	description?: string;
	institutionId: string;
	language: string;
	instructorIdList?: string[];
	name: string;
	slug: string;
	summary?: string;
	taxonomyTermIdList?: string[];
};
export type AdminSectionGameListingUserResponseDto = {
	id: string;
	email: string;
	firstName?: string;
	lastName?: string;
};
export type AdminSectionRosterResponseDto = {
	userList: AdminSectionGameListingUserResponseDto[];
};
export type UpdateAdminSectionRequestDto = {
	code?: string;
	courseIdList?: string[];
	description?: string;
	institutionId?: string;
	language?: string;
	instructorIdList?: string[];
	name?: string;
	slug?: string;
	status?: EducationCatalogStatus;
	summary?: string;
	taxonomyTermIdList?: string[];
};
export type AdminSectionGameListingInstitutionResponseDto = {
	id: string;
	name: string;
	slug: string;
};
export type AdminSectionGameListingPublisherResponseDto = {
	id: string;
	name: string;
	slug: string;
};
export type AdminSectionGameListingResponseDto = {
	availability: object;
	editRevision: number;
	revisionOf?: string;
	id: string;
	institution: AdminSectionGameListingInstitutionResponseDto;
	sectionId: string;
	sectionName: string;
	sectionSlug: string;
	gameId: string;
	gameTitle: string;
	gameSlug: string;
	publisher: AdminSectionGameListingPublisherResponseDto;
	gameVersionId: string;
	publisherVersion: string;
	supportedUntil?: string;
	designatedPayor: SectionGameListingDesignatedPayor;
	price?: MoneyDto;
	includedLicensePrice?: MoneyDto;
	additionalLicensePrice?: MoneyDto;
	includedLicenseQuantity?: number;
	customizationId?: string;
	customizationCreatedAt?: string;
	customizationPublishedAt?: string;
	licenseDurationDays?: number;
	licenseEndAt?: string;
	language: string;
	courseType: string;
	courseId?: string;
	startAt: string;
	endAt: string;
	publishedAt?: string;
	gamePublishedAt?: string;
};
export type GetAdminSectionGameListingResponseDto = {
	sectionGameListing: AdminSectionGameListingResponseDto;
};
export type AdminGameListingPriceRequestDto = {
	minorUnitAmount: number;
	currency: "USD";
};
export type CreateAdminSectionGameListingRequestDto = {
	sectionId: string;
	courseId?: string;
	gameVersionId: string;
	designatedPayor: "student" | "institution";
	price?: AdminStudentGameListingPriceRequestDto;
	includedLicensePrice?: AdminGameListingPriceRequestDto;
	additionalLicensePrice?: AdminGameListingPriceRequestDto;
	includedLicenseQuantity?: number;
	licenseDurationDays?: number;
	licenseEndAt?: string;
	customizationId?: string;
	startAt: string;
	endAt: string;
	publishedAt?: string;
};
export type GetAdminSectionGameListingListResponseDto = {
	sectionGameListingList: AdminSectionGameListingResponseDto[];
	totalItemCount: number;
};
export type AdminSectionGameListingLicenseResponseDto = {
	id: string;
	email: string;
	firstName?: string;
	lastName?: string;
	licenseId: string;
	licenseStartAt: string;
	licenseEndAt: string;
};
export type AdminSectionGameListingCodeResponseDto = {
	id: string;
	code?: string;
	codeSuffix: string;
	isEmailInvitation?: boolean;
	expiresAt: string;
	revokedAt?: string;
	usedCount: number;
};
export type GetAdminSectionGameListingDetailResponseDto = {
	sectionGameListing: AdminSectionGameListingResponseDto;
	userList: AdminSectionGameListingLicenseResponseDto[];
	acquisitionCodeList: AdminSectionGameListingCodeResponseDto[];
};
export type UpdateAdminSectionGameListingRequestDto = {
	expectedRevision?: number;
	sectionId?: string;
	courseId?: string;
	gameVersionId?: string;
	designatedPayor?: "student" | "institution";
	price?: AdminStudentGameListingPriceRequestDto | null;
	includedLicensePrice?: AdminGameListingPriceRequestDto | null;
	additionalLicensePrice?: AdminGameListingPriceRequestDto | null;
	includedLicenseQuantity?: number | null;
	licenseDurationDays?: number | null;
	licenseEndAt?: string | null;
	customizationId?: string | null;
	startAt?: string;
	endAt?: string;
	publishedAt?: string | null;
};
export type ExtendSectionGameLicensesRequestDto = {};
export type AdminInstructorListItemResponseDto = {
	id: string;
	name: string;
	slug: string;
	hasAccount: boolean;
};
export type GetAdminInstructorListResponseDto = {
	instructorList: AdminInstructorListItemResponseDto[];
	totalItemCount: number;
};
export type AdminInstructorInstitutionResponseDto = {
	id: string;
	name: string;
	slug: string;
};
export type AdminInstructorSectionResponseDto = {
	id: string;
	name: string;
	code: string;
	slug: string;
	institution: AdminInstructorInstitutionResponseDto;
};
export type AdminInstructorAccountUserResponseDto = {
	id: string;
	email: string;
	firstName?: string;
	lastName?: string;
};
export type AdminInstructorResponseDto = {
	id: string;
	name: string;
	slug: string;
	institutionList: AdminInstructorInstitutionResponseDto[];
	sectionList: AdminInstructorSectionResponseDto[];
	accountUser?: AdminInstructorAccountUserResponseDto;
};
export type GetAdminInstructorResponseDto = {
	instructor: AdminInstructorResponseDto;
};
export type CreateAdminInstructorRequestDto = {
	sectionIdList?: string[];
	institutionIdList?: string[];
	name: string;
	slug: string;
};
export type UpdateAdminInstructorRequestDto = {
	sectionIdList?: string[];
	institutionIdList?: string[];
	name?: string;
	slug?: string;
};
export type CourseResponseDto = {
	id: string;
	institution: InstitutionResponseDto;
	name: string;
	code: string;
	courseType: "standard" | "game-based";
	slug: string;
	cover?: MediaResponseDto;
	summary?: string;
	description?: string;
	status: EducationCatalogStatus;
};
export type GetCourseListResponseDto = {
	courseList: CourseResponseDto[];
	totalItemCount: number;
};
export type GetCourseResponseDto = {
	course: CourseResponseDto;
};
export type CreateAdminCourseRequestDto = {
	description?: string;
	courseType?: "standard" | "game-based";
	institutionId: string;
	name: string;
	code: string;
	slug: string;
	summary?: string;
};
export type UpdateAdminCourseRequestDto = {
	description?: string;
	courseType?: "standard" | "game-based";
	code?: string;
	institutionId?: string;
	name?: string;
	slug?: string;
	status?: EducationCatalogStatus;
	summary?: string;
};
export type ResourceRequestDto = {};
export type AgreementRequestDto = {};
export type AgreementAssignmentDto = {};
export type CreateAdminInstructorInvitationResponseDto = {
	message: string;
	expiresAt: string;
	invitationUrl?: string;
};
export type LinkAdminInstructorAccountRequestDto = {
	email: string;
};
export type LinkAdminPublisherMemberResponseDto = {
	message: string;
};
export type LinkAdminPublisherMemberRequestDto = {
	email: string;
};
export type SupportTicketCategory =
  | "general"
  | "game_technical_support"
  | "unlisted_institution"
  | "unlisted_section"
  | "unlisted_game";
export type SupportTicketStatus = "open" | "in_progress" | "resolved";
export type SupportTicketUrgency = "normal" | "low" | "high";
export type SupportRequesterResponseDto = {
	id: string;
	email: string;
	name?: string;
};
export type SupportTicketListItemResponseDto = {
	id: string;
	category: SupportTicketCategory;
	status: SupportTicketStatus;
	urgency?: SupportTicketUrgency;
	subject: string;
	institutionName?: string;
	courseName?: string;
	gameTitle?: string;
	gameId?: string;
	requester?: SupportRequesterResponseDto;
	lastActivityAt: string;
};
export type SupportTicketListResponseDto = {
	itemList: SupportTicketListItemResponseDto[];
	total: number;
};
export type SupportMessageVisibility = "public" | "private_note";
export type SupportMessageResponseDto = {
	id: string;
	authorName: string;
	visibility: SupportMessageVisibility;
	body: string;
	createdAt: string;
};
export type SupportTicketEventResponseDto = {
	eventType: string;
	previousValue?: string;
	newValue: string;
	actorName: string;
	createdAt: string;
};
export type SupportTicketDetailResponseDto = {
	id: string;
	category: SupportTicketCategory;
	status: SupportTicketStatus;
	urgency?: SupportTicketUrgency;
	subject: string;
	institutionName?: string;
	courseName?: string;
	gameTitle?: string;
	gameId?: string;
	requester?: SupportRequesterResponseDto;
	lastActivityAt: string;
	messageList: SupportMessageResponseDto[];
	eventList?: SupportTicketEventResponseDto[];
	instructorName?: string;
	requestedSectionName?: string;
	gameVersion?: string;
	supportedUntil?: string;
};
export type CreateAdminSupportTicketMessageRequestDto = {
	body: string;
	visibility?: SupportMessageVisibility;
};
export type UpdateSupportTicketStatusRequestDto = {
	status: SupportTicketStatus;
};
export type UpdateSupportTicketUrgencyRequestDto = {
	urgency: SupportTicketUrgency;
};
export type SessionUserResponseDto = {
	id: string;
	email: string;
	firstName?: string | null;
	lastName?: string | null;
	roles: (
    "student" | "instructor" | "publisher_member" | "institution_member"
	)[];
};
export type MessageResponseDto = {
	message: string;
};
export type RegisterRequestDto = {
	email: string;
	backTo?: string;
	locale?: "en" | "es";
	password: string;
	firstName?: string;
	lastName?: string;
};
export type LoginRequestDto = {
	email: string;
	backTo?: string;
	locale?: "en" | "es";
	password: string;
};
export type EmailRequestDto = {
	email: string;
	backTo?: string;
	locale?: "en" | "es";
};
export type TokenRequestDto = {
	token: string;
};
export type ResetPasswordRequestDto = {
	token: string;
	password: string;
};
export type GameCheckoutResponseDto = {
	checkoutUrl: string;
	checkoutSessionId: string;
};
export type GameAcquisitionRequestDto = {
	publicListingId: string;
	language: string;
};
export type PublisherResponseDto = {
	id: string;
	name: string;
	slug: string;
	websiteUrl?: string;
};
export type TaxonomyTermResponseDto = {
	id: string;
	type: TaxonomyType;
	label: string;
	slug: string;
};
export type GameTaxonomyTermResponseDto = {
	taxonomyTerm: TaxonomyTermResponseDto;
	isPrimary: boolean;
	sortOrder: number;
};
export type GameResponseDto = {
	id: string;
	title: string;
	slug: string;
	summary?: string;
	description?: string;
	cover?: MediaResponseDto;
	publisher: PublisherResponseDto;
	taxonomyList: GameTaxonomyTermResponseDto[];
	estimatedLengthMinutesMin?: number;
	estimatedLengthMinutesMax?: number;
	featured?: boolean;
	mediaList?: MediaResponseDto[];
	publishedAt?: string;
};
export type GetGameListResponseDto = {
	gameList: GameResponseDto[];
	totalItemCount: number;
};
export type PublicGameListingPriceGroupResponseDto = {
	price: MoneyDto;
	languageList: string[];
};
export type PublicGameListingResponseDto = {
	id: string;
	priceGroupList: PublicGameListingPriceGroupResponseDto[];
	startAt: string;
	endAt?: string;
};
export type GameVersionResponseDto = {
	id: string;
	publicListingList: PublicGameListingResponseDto[];
	description?: string;
	publisherVersion: string;
	supportedUntil?: string;
	runUrl?: string | null;
	publishedAt?: string;
};
export type GetGameResponseDto = {
	game: GameResponseDto;
	gameVersionList: GameVersionResponseDto[];
};
export type SectionFinderInstitutionResponseDto = {
	id: string;
	name: string;
	slug: string;
};
export type SectionFinderResponseDto = {
	courseList: SectionCourseResponseDto[];
	instructorList: SectionInstructorResponseDto[];
	availableGameCount: number;
	id: string;
	institution: SectionFinderInstitutionResponseDto;
	name: string;
	code: string;
	slug: string;
	summary?: string;
	description?: string;
};
export type GetSectionFinderListResponseDto = {
	sectionList: SectionFinderResponseDto[];
	totalItemCount: number;
};
export type GetSectionListResponseDto = {
	sectionList: SectionResponseDto[];
	totalItemCount: number;
};
export type RedeemAcquisitionCodeResponseDto = {
	licenseId: string;
	licenseDurationDays?: number;
	licenseEndAt?: string;
};
export type RedeemAcquisitionCodeRequestDto = {
	code: string;
};
export type AssignmentLevelResponseDto = {
	sectionIndex: string;
	label: string;
	points?: number;
};
export type AssignmentRangeResponseDto = {
	minimum: number;
	maximum: number;
	value: string;
};
export type AssignmentRequirementsResponseDto = {
	method: string;
	scoreMaximum: number;
	completionThresholdPercent?: number;
	levelList: AssignmentLevelResponseDto[];
	passFailRanges?: AssignmentRangeResponseDto[];
	letterGradeRanges?: AssignmentRangeResponseDto[];
};
export type SectionGameListingSectionResponseDto = {
	courseNameList: string[];
	instructorNameList: string[];
	id: string;
	name: string;
	slug: string;
	institution: InstitutionResponseDto;
};
export type SectionGameListingResponseDto = {
	requirements?: AssignmentRequirementsResponseDto;
	id: string;
	section: SectionGameListingSectionResponseDto;
	game: GameResponseDto;
	designatedPayor: SectionGameListingDesignatedPayor;
	gameVersionId: string;
	supportedUntil?: string;
	price?: MoneyDto;
	includedLicenseQuantity?: number;
	customizationId?: string;
	language: string;
	courseType: string;
	startAt: string;
	endAt: string;
	licenseDurationDays?: number;
	licenseEndAt?: string;
	createdAt: string;
	updatedAt: string;
};
export type GetSectionGameListingResponseDto = {
	sectionGameListing: SectionGameListingResponseDto;
};
export type GetSectionGameListingListResponseDto = {
	sectionGameListingList: SectionGameListingResponseDto[];
	totalItemCount: number;
};
export type InstructorProfileResponseDto = {
	id: string;
	name: string;
	slug: string;
};
export type InstructorInstitutionResponseDto = {
	id: string;
	name: string;
	slug: string;
};
export type InstructorCourseResponseDto = {
	id: string;
	name: string;
};
export type InstructorSectionGameListingSummaryResponseDto = {
	startAt: string;
	endAt: string;
	designatedPayor: SectionGameListingDesignatedPayor;
	price?: MoneyDto;
	isAvailable: boolean;
	hasGradingRule: boolean;
	isGradingFinalized: boolean;
	studentCount: number;
	reportingCount: number;
	isPreviousRevision: boolean;
	id: string;
	gameTitle: string;
	publisherVersion: string;
	supportedUntil?: string;
};
export type InstructorSectionListItemResponseDto = {
	id: string;
	institution: InstructorInstitutionResponseDto;
	name: string;
	code: string;
	slug: string;
	language: string;
	courseList: InstructorCourseResponseDto[];
	sectionGameListingList: InstructorSectionGameListingSummaryResponseDto[];
};
export type InstructorSectionListResponseDto = {
	/** Total matching records when pagination is requested. */
	totalItemCount?: number;
	sectionList: InstructorSectionListItemResponseDto[];
};
export type InstructorProgressSummaryResponseDto = {
	playTimeSeconds?: number | null;
	sessionCount?: number | null;
	completionPercent?: number | null;
	completed?: boolean | null;
	metrics?: {
		[key: string]: any;
	} | null;
};
export type InstructorProgressSectionResponseDto = {
	sectionIndex: string;
	completionPercent?: number | null;
	completed?: boolean | null;
	metrics?: {
		[key: string]: any;
	} | null;
};
export type InstructorProgressResponseDto = {
	schemaVersion: number;
	state?: "complete" | "incomplete" | "unknown" | "incompatible";
	updatedAt: string;
	summary?: InstructorProgressSummaryResponseDto | null;
	sectionList?: InstructorProgressSectionResponseDto[];
};
export type InstructorGradeSectionResultResponseDto = {
	sectionIndex: string;
	label: string;
	points: number;
	pointsPossible: number;
	percentage: number;
};
export type InstructorGradeResultContentResponseDto = {
	scoreGiven: number | null;
	letterGrade?: string;
	passFail?: "pass" | "fail";
	scoreMaximum: number;
	percentage: number | null;
	activityProgress: "unknown" | "in_progress" | "completed";
	gradingProgress: "not_ready" | "pending" | "fully_graded" | "incompatible";
	sectionResultList: InstructorGradeSectionResultResponseDto[];
};
export type InstructorGradeResultResponseDto = {
	isFinal: boolean;
	ruleRevision: number;
	content: InstructorGradeResultContentResponseDto;
	createdAt: string;
};
export type InstructorStudentResponseDto = {
	id: string;
	email: string;
	firstName?: string;
	lastName?: string;
	licenseStatus: "active" | "upcoming" | "expired";
	startAt: string;
	endAt: string;
	progress?: InstructorProgressResponseDto;
	gradeResult?: InstructorGradeResultResponseDto;
	gradeCalculationState:
    "unassigned" | "live" | "pending" | "final" | "needs_review";
};
export type GradePointRangeDto = {
	minimum: number;
	maximum: number;
	value: string;
};
export type PassFailPointRangeDto = {
	minimum: number;
	maximum: number;
	value: "pass" | "fail";
};
export type CreateInstructorSectionGameGradingRuleRequestDto = {
	levelPoints?: {
		[key: string]: number;
	};
	letterGradeRanges?: GradePointRangeDto[];
	passFailRanges?: PassFailPointRangeDto[];
	schemaVersion: number;
	progressSchemaVersion: number;
	method: "points" | "completion_points" | "completion_threshold";
	sectionIndexList: string[];
	scoreMaximum: number;
	completionThresholdPercent?: number;
};
export type InstructorSectionGameGradingRuleResponseDto = {
	id: string;
	revision: number;
	updatedAt?: string;
	config: CreateInstructorSectionGameGradingRuleRequestDto;
	createdAt: string;
};
export type InstructorProgressMetricDefinitionResponseDto = {
	key: string;
	label: string;
	pointsPossible?: number;
};
export type InstructorProgressStructureSectionResponseDto = {
	sectionIndex: string;
	label: string;
	metricList: InstructorProgressMetricDefinitionResponseDto[];
};
export type InstructorProgressStructureResponseDto = {
	schemaVersion: number;
	sectionList: InstructorProgressStructureSectionResponseDto[];
};
export type InstructorSectionGameListingResponseDto = {
	startAt: string;
	endAt: string;
	designatedPayor: SectionGameListingDesignatedPayor;
	price?: MoneyDto;
	isAvailable: boolean;
	hasGradingRule: boolean;
	isGradingFinalized: boolean;
	studentCount: number;
	reportingCount: number;
	isPreviousRevision: boolean;
	id: string;
	gameTitle: string;
	publisherVersion: string;
	supportedUntil?: string;
	canCreateInvite: boolean;
	isGradeCalculationPending: boolean;
	studentList: InstructorStudentResponseDto[];
	totalStudentCount: number;
	gradingRule?: InstructorSectionGameGradingRuleResponseDto;
	progressStructure?: InstructorProgressStructureResponseDto;
};
export type InstructorSectionResponseDto = {
	section: InstructorSectionListItemResponseDto;
	sectionGameListingList: InstructorSectionGameListingResponseDto[];
};
export type EmailSectionAcquisitionLinkRequestDto = {
	email: string;
	locale: "en" | "es";
};
export type InstructorSectionInviteResponseDto = {
	code: string;
	expiresAt: string;
};
export type SaveInstructorLevelGradingRuleRequestDto = {
	letterGradeRanges?: GradePointRangeDto[];
	passFailRanges?: PassFailPointRangeDto[];
	schemaVersion: number;
	progressSchemaVersion: number;
	sectionIndexList: string[];
	scoreMaximum: number;
	method: "completion_points";
	levelPoints: {
		[key: string]: number;
	};
};
export type InstructorInvitationResponseDto = {
	accountExists: boolean;
	email: string;
	expiresAt: string;
	instructorName: string;
};
export type AcceptInstructorInvitationResponseDto = {
	accountCreated: boolean;
	email: string;
	instructorName: string;
	message: string;
};
export type AcceptInstructorInvitationRequestDto = {
	firstName?: string;
	lastName?: string;
	password?: string;
	token: string;
};
export type PublisherUsageCountsResponseDto = {
	eventCount: number;
	learnerCount: number;
	lastActivityAt: string | null;
};
export type PublisherUsageItemResponseDto = {
	eventCount: number;
	learnerCount: number;
	lastActivityAt: string | null;
	gameId: string;
	gameTitle: string;
};
export type PublisherUsageBucketResponseDto = {
	eventCount: number;
	learnerCount: number;
	lastActivityAt: string | null;
	bucketStartAt: string;
};
export type PublisherUsageReportResponseDto = {
	from: string;
	to: string;
	interval: "day" | "week" | "month" | "year";
	total: PublisherUsageCountsResponseDto;
	reportList: PublisherUsageItemResponseDto[];
	timeSeriesList: PublisherUsageBucketResponseDto[];
};
export type PublisherRevenueReportItemResponseDto = {
	currency: string;
	gameId: string;
	gameTitle: string;
	institutionFundedLicenseCount: number;
	paidAcquisitionCount: number;
	/** Calculated institution package and additional license revenue in minor currency units. */
	institutionRevenueMinorUnitAmount: number;
	/** Gross paid acquisition amount in minor currency units. */
	paidSalesMinorUnitAmount: number;
	publisherId: string;
	publisherName: string;
};
export type PublisherRevenueTimeSeriesResponseDto = {
	bucketStartAt: string;
	currency: string;
	paidAcquisitionCount: number;
	/** Calculated institution package and additional license revenue in minor currency units. */
	institutionRevenueMinorUnitAmount: number;
	/** Gross paid acquisition amount in minor currency units. */
	paidSalesMinorUnitAmount: number;
};
export type PublisherRevenueReportResponseDto = {
	from: string;
	interval: "day" | "week" | "month" | "year";
	reportList: PublisherRevenueReportItemResponseDto[];
	timeSeriesList: PublisherRevenueTimeSeriesResponseDto[];
	to: string;
};
export type AcceptAgreementDto = {};
export type UserLibraryInstitutionResponseDto = {
	id: string;
	name: string;
	slug: string;
};
export type UserLibraryGameResponseDto = {
	id: string;
	title: string;
	slug: string;
};
export type UserLibraryProgressMetricDefinitionResponseDto = {
	key: string;
	label: string;
	pointsPossible?: number;
};
export type UserLibraryProgressStructureSectionResponseDto = {
	sectionIndex: string;
	label: string;
	metricList: UserLibraryProgressMetricDefinitionResponseDto[];
};
export type UserLibraryProgressStructureResponseDto = {
	schemaVersion: number;
	sectionList: UserLibraryProgressStructureSectionResponseDto[];
};
export type UserLibraryVersionResponseDto = {
	id: string;
	publisherVersion: string;
	supportedUntil?: string;
	runUrl?: string | null;
	progressStructure?: UserLibraryProgressStructureResponseDto;
};
export type UserLibrarySectionResponseDto = {
	id: string;
	name: string;
	slug: string;
	institution: UserLibraryInstitutionResponseDto;
};
export type UserLibraryProgressSummaryResponseDto = {
	playTimeSeconds?: number | null;
	sessionCount?: number | null;
	completionPercent?: number | null;
	completed?: boolean | null;
	metrics?: {
		[key: string]: any;
	} | null;
};
export type UserLibraryProgressSectionResponseDto = {
	sectionIndex: string;
	completionPercent?: number | null;
	completed?: boolean | null;
	metrics?: {
		[key: string]: any;
	} | null;
};
export type UserLibraryProgressResponseDto = {
	schemaVersion: number;
	state?: "complete" | "incomplete" | "unknown" | "incompatible";
	updatedAt: string;
	summary?: UserLibraryProgressSummaryResponseDto | null;
	sectionList?: UserLibraryProgressSectionResponseDto[];
};
export type UserLibraryGradeSectionResultResponseDto = {
	sectionIndex: string;
	label: string;
	points: number;
	pointsPossible: number;
	percentage: number;
};
export type UserLibraryGradeResultContentResponseDto = {
	scoreGiven: number | null;
	letterGrade?: string;
	passFail?: "pass" | "fail";
	scoreMaximum: number;
	percentage: number | null;
	activityProgress: "unknown" | "in_progress" | "completed";
	gradingProgress: "not_ready" | "pending" | "fully_graded" | "incompatible";
	sectionResultList: UserLibraryGradeSectionResultResponseDto[];
};
export type UserLibraryGradeResultResponseDto = {
	isFinal: boolean;
	ruleRevision: number;
	content: UserLibraryGradeResultContentResponseDto;
	createdAt: string;
};
export type UserLibraryItemResponseDto = {
	gradingEndAt?: string;
	requirements?: AssignmentRequirementsResponseDto;
	id: string;
	game: UserLibraryGameResponseDto;
	gameVersion: UserLibraryVersionResponseDto;
	language: string;
	courseType: string;
	customizationId?: string;
	section?: UserLibrarySectionResponseDto;
	sectionGameListingId?: string;
	startAt: string;
	endAt: string;
	createdAt: string;
	isActive: boolean;
	status: "active" | "scheduled" | "expired";
	acquisitionMechanism: string;
	progress?: UserLibraryProgressResponseDto;
	gradeResult?: UserLibraryGradeResultResponseDto;
	gradeCalculationState:
    "unassigned" | "live" | "pending" | "final" | "needs_review";
};
export type UserLibraryResponseDto = {
	/** Total matching records when pagination is requested. */
	totalItemCount?: number;
	institutionList?: UserLibraryInstitutionResponseDto[];
	recentInstitutionId?: string;
	itemList: UserLibraryItemResponseDto[];
};
export type GameLaunchResponseDto = {
	licenseId: string;
	launchUrl: string;
	launchMode: "direct" | "proxy";
	launchTicket?: string;
	gameVersionId: string;
	validForSeconds?: number;
};
export type UpdateProfileRequestDto = {
	firstName: string;
	lastName: string;
};
export type GameCheckoutStatusResponseDto = {
	status: GamePaymentAttemptStatus;
	checkoutUrl?: string;
};
export type UserPaymentAttemptResponseDto = {
	publicListing?: boolean;
	id: string;
	gameTitle: string;
	price: object;
	status: GamePaymentAttemptStatus;
	createdAt: string;
	fulfilledAt?: string;
	canRevalidate: boolean;
};
export type UserPaymentAttemptListResponseDto = {
	/** Total matching records when pagination is requested. */
	totalItemCount?: number;
	selectedAttempt?: UserPaymentAttemptResponseDto;
	itemList: UserPaymentAttemptResponseDto[];
};
export type ChangePasswordRequestDto = {
	currentPassword: string;
	password: string;
};
export type CreateSupportTicketRequestDto = {
	category: SupportTicketCategory;
	subject?: string;
	message: string;
	institutionId?: string;
	courseId?: string;
	gameVersionId?: string;
	requestedInstitutionName?: string;
	requestedCourseName?: string;
	instructorName?: string;
	requestedSectionName?: string;
	requestedGameTitle?: string;
};
export type CreateSupportTicketMessageRequestDto = {
	body: string;
};
export const {
	useAdminGetSessionQuery,
	useAdminGetUserListQuery,
	useAdminGetUserQuery,
	useAdminGetAcquisitionListQuery,
	useAdminGetAcquisitionReportQuery,
	useAdminGetAcquisitionQuery,
	useAdminGetPaymentAttemptListQuery,
	useAdminBillingGetPaymentAttemptQuery,
	useAdminGetLicenseListQuery,
	useAdminGetAcquisitionCodeListQuery,
	useAdminGetAcquisitionCodeQuery,
	useAdminCreateAcquisitionCodesMutation,
	useAdminRevokeAcquisitionCodeMutation,
	useAdminGetPublisherListQuery,
	useAdminCreatePublisherMutation,
	useAdminUpdatePublisherMutation,
	useAdminGetPublisherByIdQuery,
	useAdminCatalogGetGameVersionOptionsQuery,
	useAdminGetGameListQuery,
	useAdminCreateGameMutation,
	useAdminUpdateGameMutation,
	useAdminGetGameByIdQuery,
	useAdminCreateGameVersionMutation,
	useAdminUpdateGameVersionMutation,
	useAdminCreatePublicGameListingMutation,
	useAdminUpdatePublicGameListingMutation,
	useAdminGetGameListingListQuery,
	useAdminGetTaxonomyTermListQuery,
	useAdminCreateTaxonomyTermMutation,
	useAdminGetTaxonomyUsageQuery,
	useAdminUpdateTaxonomyTermMutation,
	useAdminGetInstitutionListQuery,
	useAdminCreateInstitutionMutation,
	useAdminGetInstitutionByIdQuery,
	useAdminUpdateInstitutionMutation,
	useAdminGetSectionListQuery,
	useAdminCreateSectionMutation,
	useAdminEducationGetSectionRosterQuery,
	useAdminGetSectionByIdQuery,
	useAdminUpdateSectionMutation,
	useAdminCreateSectionGameListingMutation,
	useAdminGetSectionGameListingListQuery,
	useAdminGetSectionGameListingByIdQuery,
	useAdminUpdateSectionGameListingMutation,
	useAdminEducationGetSectionGameLicensePageQuery,
	useAdminEducationExtendSectionGameLicensesMutation,
	useAdminEducationGetSectionGameCodePageQuery,
	useAdminGetInstructorListQuery,
	useAdminCreateInstructorMutation,
	useAdminGetInstructorByIdQuery,
	useAdminUpdateInstructorMutation,
	useAdminGetCourseListQuery,
	useAdminCreateCourseMutation,
	useAdminGetCourseByIdQuery,
	useAdminUpdateCourseMutation,
	useAdminGameDocumentsResourcesQuery,
	useAdminGameDocumentsCreateResourceMutation,
	useAdminGameDocumentsUpdateResourceMutation,
	useAdminGameDocumentsAgreementsQuery,
	useAdminGameDocumentsCreateAgreementMutation,
	useAdminGameDocumentsUpdateAgreementMutation,
	useAdminGameDocumentsAgreementQuery,
	useAdminGameDocumentsAssignAgreementMutation,
	useAdminInstructorAccountCreateInvitationMutation,
	useAdminInstructorAccountLinkAccountMutation,
	useAdminPublisherMemberLinkMemberMutation,
	useAdminSupportGetTicketListQuery,
	useAdminSupportGetTicketQuery,
	useAdminSupportAddMessageMutation,
	useAdminSupportUpdateStatusMutation,
	useAdminSupportUpdateUrgencyMutation,
	useAuthGetSessionQuery,
	useAuthRegisterMutation,
	useAuthLoginMutation,
	useAuthLogoutMutation,
	useAuthResendVerificationMutation,
	useAuthConfirmEmailMutation,
	useAuthRequestPasswordResetMutation,
	useAuthResetPasswordMutation,
	useGameAcquireGameMutation,
	useGameGetGameListQuery,
	useGameGetFeaturedGameListQuery,
	useGameGetGameQuery,
	useInstitutionGetInstitutionListQuery,
	useInstitutionGetInstitutionBySlugQuery,
	useInstitutionGetInstitutionByIdQuery,
	useCourseGetCourseListQuery,
	useCourseGetCourseBySlugQuery,
	useCourseGetCourseByIdQuery,
	useSectionFindSectionsQuery,
	useSectionGetSectionListQuery,
	useSectionGetSectionBySlugQuery,
	useSectionGetSectionByIdQuery,
	useSectionGameListingRedeemAcquisitionCodeMutation,
	useSectionGameListingGetPreviousInviteMutation,
	useSectionGameListingAcquireSectionGameListingMutation,
	useSectionGameListingGetSectionGameListingListQuery,
	useSectionGameListingGetSectionGameListingByIdQuery,
	useStripeWebhookProcessWebhookMutation,
	useHealthAliveQuery,
	useHealthCheckQuery,
	useInstructorGetProfileQuery,
	useInstructorGetSectionListQuery,
	useInstructorGetSectionQuery,
	useInstructorGetProgressStatisticsQuery,
	useInstructorGetAcquisitionLinksQuery,
	useInstructorEmailAcquisitionLinkMutation,
	useInstructorCreateSectionInviteMutation,
	useInstructorCreateSectionGameGradingRuleMutation,
	useInstructorInvitationGetDetailsQuery,
	useInstructorInvitationAcceptMutation,
	usePublisherGetUsageQuery,
	usePublisherGetRevenueQuery,
	useGameDocumentsPublicResourcesQuery,
	useGameDocumentsLicenseDocumentsQuery,
	useGameDocumentsAcceptAgreementMutation,
	useGameDocumentsInstructorResourcesQuery,
	useUserGetLibraryQuery,
	useUserGetLibraryItemQuery,
	useUserLaunchGameMutation,
	useUserGetOwnUserQuery,
	useUserUpdateProfileMutation,
	useUserGetCheckoutStatusQuery,
	useUserGetPaymentAttemptsQuery,
	useUserRevalidatePaymentAttemptMutation,
	useUserChangePasswordMutation,
	useUserSupportGetTicketListQuery,
	useUserSupportCreateTicketMutation,
	useUserSupportGetTicketQuery,
	useUserSupportAddMessageMutation,
} = injectedRtkApi;
