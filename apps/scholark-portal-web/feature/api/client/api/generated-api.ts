import { api } from "./api-base";
const injectedRtkApi = api.injectEndpoints({
	endpoints: (build) => ({
		adminGetSession: build.query<
			AdminGetSessionApiResponse,
			AdminGetSessionApiArg
		>({
			query: () => ({ url: `/api/v1/admin/session` }),
		}),
		adminGetInstitutionList: build.query<
			AdminGetInstitutionListApiResponse,
			AdminGetInstitutionListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/institutions`,
				params: {
					status: queryArg.status,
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
					gameId: queryArg.gameId,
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
		adminGetInstructorList: build.query<
			AdminGetInstructorListApiResponse,
			AdminGetInstructorListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/instructors`,
				params: {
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
		adminGetPublisherList: build.query<
			AdminGetPublisherListApiResponse,
			AdminGetPublisherListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/publishers`,
				params: {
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
		adminGetGameList: build.query<
			AdminGetGameListApiResponse,
			AdminGetGameListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/games`,
				params: {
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
					type: queryArg["type"],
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
		adminGetUserList: build.query<
			AdminGetUserListApiResponse,
			AdminGetUserListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/users`,
				params: {
					status: queryArg.status,
					limit: queryArg.limit,
					offset: queryArg.offset,
					q: queryArg.q,
					id: queryArg.id,
				},
			}),
		}),
		adminGetAcquisitionList: build.query<
			AdminGetAcquisitionListApiResponse,
			AdminGetAcquisitionListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/billing/acquisitions`,
				params: {
					mechanism: queryArg.mechanism,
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
					status: queryArg.status,
					limit: queryArg.limit,
					offset: queryArg.offset,
					q: queryArg.q,
					id: queryArg.id,
				},
			}),
		}),
		adminGetLicenseList: build.query<
			AdminGetLicenseListApiResponse,
			AdminGetLicenseListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/billing/licenses`,
				params: {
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
					institutionId: queryArg.institutionId,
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
		adminGetCourseList: build.query<
			AdminGetCourseListApiResponse,
			AdminGetCourseListApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/admin/courses`,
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
			query: () => ({ url: `/api/v1/instructor/me/sections` }),
		}),
		instructorGetSection: build.query<
			InstructorGetSectionApiResponse,
			InstructorGetSectionApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/instructor/me/sections/${queryArg.sectionId}`,
			}),
		}),
		instructorCreateSectionGameGradingRule: build.mutation<
			InstructorCreateSectionGameGradingRuleApiResponse,
			InstructorCreateSectionGameGradingRuleApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/instructor/me/sections/${queryArg.sectionId}/game-listings/${queryArg.sectionGameListingId}/grading-rules`,
				method: "POST",
				body: queryArg.createInstructorSectionGameGradingRuleRequestDto,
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
		publisherGetRevenue: build.query<
			PublisherGetRevenueApiResponse,
			PublisherGetRevenueApiArg
		>({
			query: (queryArg) => ({
				url: `/api/v1/publisher/me/revenue`,
				params: {
					from: queryArg["from"],
					interval: queryArg.interval,
					to: queryArg.to,
				},
			}),
		}),
		userGetLibrary: build.query<
			UserGetLibraryApiResponse,
			UserGetLibraryApiArg
		>({
			query: () => ({ url: `/api/v1/user/me/library` }),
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
			query: () => ({ url: `/api/v1/user/me/payment-attempts` }),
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
export type AdminGetInstitutionListApiResponse =
/** status 200  */ GetInstitutionListResponseDto;
export type AdminGetInstitutionListApiArg = {
	status?: EducationCatalogStatus;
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
	gameId?: string;
	limit?: number;
	offset?: number;
	q?: string;
	id?: string[];
};
export type AdminGetSectionGameListingByIdApiResponse =
/** status 200  */ GetAdminSectionGameListingResponseDto;
export type AdminGetSectionGameListingByIdApiArg = {
	id: string;
};
export type AdminUpdateSectionGameListingApiResponse =
/** status 200  */ GetAdminSectionGameListingResponseDto;
export type AdminUpdateSectionGameListingApiArg = {
	id: string;
	updateAdminSectionGameListingRequestDto: UpdateAdminSectionGameListingRequestDto;
};
export type AdminGetInstructorListApiResponse =
/** status 200  */ GetAdminInstructorListResponseDto;
export type AdminGetInstructorListApiArg = {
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
export type AdminGetPublisherListApiResponse =
/** status 200  */ GetAdminPublisherListResponseDto;
export type AdminGetPublisherListApiArg = {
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
export type AdminGetGameListApiResponse =
/** status 200  */ GetAdminGameListResponseDto;
export type AdminGetGameListApiArg = {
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
	type: "public" | "section";
	limit?: number;
	offset?: number;
	q?: string;
	id?: string[];
};
export type AdminGetTaxonomyTermListApiResponse =
/** status 200  */ GetAdminTaxonomyTermListResponseDto;
export type AdminGetTaxonomyTermListApiArg = {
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
export type AdminUpdateTaxonomyTermApiResponse =
/** status 200  */ AdminTaxonomyTermResponseDto;
export type AdminUpdateTaxonomyTermApiArg = {
	id: string;
	updateAdminTaxonomyTermRequestDto: UpdateAdminTaxonomyTermRequestDto;
};
export type AdminGetUserListApiResponse =
/** status 200  */ GetAdminUserListResponseDto;
export type AdminGetUserListApiArg = {
	status?: UserStatus;
	limit?: number;
	offset?: number;
	q?: string;
	id?: string[];
};
export type AdminGetAcquisitionListApiResponse =
/** status 200  */ GetAdminAcquisitionListResponseDto;
export type AdminGetAcquisitionListApiArg = {
	mechanism?: GameAcquisitionMechanism;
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
	status?: GamePaymentAttemptStatus;
	limit?: number;
	offset?: number;
	q?: string;
	id?: string[];
};
export type AdminGetLicenseListApiResponse =
/** status 200  */ GetAdminLicenseListResponseDto;
export type AdminGetLicenseListApiArg = {
	status?: "active" | "scheduled" | "expired";
	limit?: number;
	offset?: number;
	q?: string;
	id?: string[];
};
export type AdminGetAcquisitionCodeListApiResponse =
/** status 200  */ GetAdminAcquisitionCodeListResponseDto;
export type AdminGetAcquisitionCodeListApiArg = {
	institutionId?: string;
	limit?: number;
	offset?: number;
	q?: string;
	id?: string[];
};
export type AdminGetAcquisitionCodeApiResponse =
/** status 200  */ AdminAcquisitionCodeListItemResponseDto;
export type AdminGetAcquisitionCodeApiArg = {
	id: string;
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
export type AdminGetCourseListApiResponse =
/** status 200  */ GetCourseListResponseDto;
export type AdminGetCourseListApiArg = {
	institutionId?: string;
	status?: EducationCatalogStatus;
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
export type InstructorGetSectionListApiArg = void;
export type InstructorGetSectionApiResponse =
/** status 200  */ InstructorSectionResponseDto;
export type InstructorGetSectionApiArg = {
	sectionId: string;
};
export type InstructorCreateSectionGameGradingRuleApiResponse =
/** status 201  */ InstructorSectionGameGradingRuleResponseDto;
export type InstructorCreateSectionGameGradingRuleApiArg = {
	sectionId: string;
	sectionGameListingId: string;
	createInstructorSectionGameGradingRuleRequestDto: CreateInstructorSectionGameGradingRuleRequestDto;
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
export type PublisherGetRevenueApiResponse =
/** status 200  */ PublisherRevenueReportResponseDto;
export type PublisherGetRevenueApiArg = {
	from?: string;
	interval?: "day" | "week" | "month" | "year";
	to?: string;
};
export type UserGetLibraryApiResponse =
/** status 200  */ UserLibraryResponseDto;
export type UserGetLibraryApiArg = void;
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
export type UserGetPaymentAttemptsApiArg = void;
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
export type AdminSectionListItemResponseDto = {
	id: string;
	institution: InstitutionResponseDto;
	name: string;
	code: string;
	slug: string;
	language: string;
	courseType: "standard" | "game-based";
	status: EducationCatalogStatus;
};
export type GetAdminSectionListResponseDto = {
	sectionList: AdminSectionListItemResponseDto[];
	totalItemCount: number;
};
export type SectionCourseResponseDto = {
	id: string;
	name: string;
	code: string;
	slug: string;
};
export type SectionInstructorResponseDto = {
	id: string;
	name: string;
	slug: string;
};
export type TaxonomyType = "category" | "genre" | "skill" | "subject" | "theme";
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
	courseType: "standard" | "game-based";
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
	courseType: "standard" | "game-based";
	courseIdList?: string[];
	description?: string;
	institutionId: string;
	language: string;
	instructorIdList?: string[];
	name: string;
	slug: string;
	summary?: string;
	taxonomyTermIdList?: string[];
};
export type UpdateAdminSectionRequestDto = {
	code?: string;
	courseType?: "standard" | "game-based";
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
export type SectionGameListingDesignatedPayor = "student" | "institution";
export type MoneyDto = {
	minorUnitAmount: number;
	currency: "USD";
};
export type AdminSectionGameListingResponseDto = {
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
	designatedPayor: SectionGameListingDesignatedPayor;
	price?: MoneyDto;
	includedLicenseQuantity?: number;
	customizationId?: string;
	customizationCreatedAt?: string;
	customizationPublishedAt?: string;
	licenseDurationDays: number;
	language: string;
	courseType: string;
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
	gameVersionId: string;
	designatedPayor: "student" | "institution";
	price?: AdminGameListingPriceRequestDto;
	includedLicenseQuantity?: number;
	licenseDurationDays: number;
	customizationId?: string;
	startAt: string;
	endAt: string;
	publishedAt?: string;
};
export type GetAdminSectionGameListingListResponseDto = {
	sectionGameListingList: AdminSectionGameListingResponseDto[];
	totalItemCount: number;
};
export type UpdateAdminSectionGameListingRequestDto = {
	sectionId?: string;
	gameVersionId?: string;
	designatedPayor?: "student" | "institution";
	price?: AdminGameListingPriceRequestDto | null;
	includedLicenseQuantity?: number | null;
	licenseDurationDays?: number;
	customizationId?: string | null;
	startAt?: string;
	endAt?: string;
	publishedAt?: string | null;
};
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
	description?: string;
	runUrl: string;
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
export type AdminPublisherResponseDto = {
	id: string;
	name: string;
	slug: string;
	websiteUrl?: string;
	gameList: AdminPublisherGameResponseDto[];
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
export type AdminGamePublicListingPriceGroupResponseDto = {
	id: string;
	price: MoneyDto;
	languageList: string[];
};
export type AdminGamePublicListingResponseDto = {
	id: string;
	priceGroupList: AdminGamePublicListingPriceGroupResponseDto[];
	available: boolean;
	publishedAt?: string;
	startAt: string;
	endAt?: string;
};
export type AdminGameCustomizationResponseDto = {
	id: string;
	createdAt: string;
	publishedAt?: string;
};
export type AdminGameVersionResponseDto = {
	id: string;
	publisherVersion: string;
	description?: string;
	runUrl: string;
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
	schemaVersion: number;
	sectionList: AdminGameProgressSectionDefinitionDto[];
};
export type CreateAdminGameVersionRequestDto = {
	publisherVersion: string;
	description?: string;
	runUrl: string;
	progressStructure?: AdminGameProgressStructureDto;
	publishedAt?: string;
};
export type UpdateAdminGameVersionRequestDto = {
	publisherVersion?: string;
	description?: string;
	runUrl?: string;
	progressStructure?: AdminGameProgressStructureDto | null;
	publishedAt?: string | null;
};
export type AdminGameListingPriceGroupRequestDto = {
	languageList: string[];
	price: AdminGameListingPriceRequestDto;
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
};
export type AdminGameListingPriceGroupResponseDto = {
	id: string;
	price: MoneyDto;
	languageList: string[];
};
export type AdminGameListingListItemResponseDto = {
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
	section?: object;
	startAt?: string;
	endAt?: string;
};
export type GetAdminGameListingListResponseDto = {
	listingList: AdminGameListingListItemResponseDto[];
	totalItemCount: number;
};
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
};
export type GetAdminAcquisitionListResponseDto = {
	acquisitionList: AdminAcquisitionListItemResponseDto[];
	totalItemCount: number;
};
export type InstitutionLicenseReportItemResponseDto = {
	activeLicenseCount: number;
	sectionId: string;
	sectionName: string;
	codeIssuedCount: number;
	codeRedemptionCount: number;
	expiredLicenseCount: number;
	gameTitle: string;
	/** Informational listing quantity; it is not enforced as a license cap. */
	includedLicenseQuantity?: number;
	institutionFundedLicenseCount: number;
	institutionId: string;
	institutionName: string;
	listingId: string;
	publisherName: string;
	publisherVersion: string;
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
	gameTitle: string;
	publisherVersion?: string;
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
export type GamePaymentAttemptStatus = "pending" | "fulfilled" | "failed";
export type AdminPaymentAttemptListItemResponseDto = {
	id: string;
	userEmail: string;
	userName: string;
	gameTitle: string;
	price: object;
	status: GamePaymentAttemptStatus;
	licenseDurationDays: number;
	createdAt?: string;
	fulfilledAt?: string;
};
export type GetAdminPaymentAttemptListResponseDto = {
	paymentAttemptList: AdminPaymentAttemptListItemResponseDto[];
	totalItemCount: number;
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
	redeemedAt?: string;
};
export type AdminAcquisitionCodeListItemResponseDto = {
	id: string;
	code: string;
	status: "active" | "expired" | "revoked";
	expiresAt: string;
	createdAt?: string;
	revokedAt?: string;
	sectionId?: string;
	sectionName?: string;
	institutionId?: string;
	institutionName?: string;
	gameTitle?: string;
	publisherVersion?: string;
	language?: string;
	courseType?: string;
	designatedPayor?: string;
	licenseDurationDays?: number;
	price?: object;
	redemptionList: AdminAcquisitionCodeRedemptionResponseDto[];
	eventList: AdminAcquisitionEventResponseDto[];
};
export type GetAdminAcquisitionCodeListResponseDto = {
	acquisitionCodeList: AdminAcquisitionCodeListItemResponseDto[];
	totalItemCount: number;
};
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
export type CourseResponseDto = {
	id: string;
	institution: InstitutionResponseDto;
	name: string;
	code: string;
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
	institutionId: string;
	name: string;
	code: string;
	slug: string;
	summary?: string;
};
export type UpdateAdminCourseRequestDto = {
	description?: string;
	code?: string;
	institutionId?: string;
	name?: string;
	slug?: string;
	status?: EducationCatalogStatus;
	summary?: string;
};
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
	requester?: SupportRequesterResponseDto;
	lastActivityAt: string;
	messageList: SupportMessageResponseDto[];
	eventList?: SupportTicketEventResponseDto[];
	instructorName?: string;
	requestedSectionName?: string;
	gameVersion?: string;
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
	password: string;
	firstName?: string;
	lastName?: string;
	backTo?: string;
	locale?: "en" | "es";
};
export type LoginRequestDto = {
	email: string;
	password: string;
};
export type EmailRequestDto = {
	email: string;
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
	runUrl: string;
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
	licenseDurationDays: number;
};
export type RedeemAcquisitionCodeRequestDto = {
	code: string;
};
export type SectionGameListingSectionResponseDto = {
	id: string;
	name: string;
	slug: string;
	institution: InstitutionResponseDto;
};
export type SectionGameListingResponseDto = {
	id: string;
	section: SectionGameListingSectionResponseDto;
	game: GameResponseDto;
	designatedPayor: SectionGameListingDesignatedPayor;
	gameVersionId: string;
	price?: MoneyDto;
	includedLicenseQuantity?: number;
	customizationId?: string;
	language: string;
	courseType: string;
	startAt: string;
	endAt: string;
	licenseDurationDays: number;
	createdAt: string;
	updatedAt: string;
};
export type GetSectionGameListingListResponseDto = {
	sectionGameListingList: SectionGameListingResponseDto[];
	totalItemCount: number;
};
export type GetSectionGameListingResponseDto = {
	sectionGameListing: SectionGameListingResponseDto;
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
export type InstructorSectionListItemResponseDto = {
	id: string;
	institution: InstructorInstitutionResponseDto;
	name: string;
	code: string;
	slug: string;
	language: string;
	courseType: "standard" | "game-based";
};
export type InstructorSectionListResponseDto = {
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
	scoreMaximum: number;
	percentage: number | null;
	activityProgress: "unknown" | "in_progress" | "completed";
	gradingProgress: "not_ready" | "pending" | "fully_graded" | "incompatible";
	sectionResultList: InstructorGradeSectionResultResponseDto[];
};
export type InstructorGradeResultResponseDto = {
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
};
export type CreateInstructorSectionGameGradingRuleRequestDto = {
	schemaVersion: number;
	progressSchemaVersion: number;
	method: "points" | "completion_threshold";
	sectionIndexList: string[];
	scoreMaximum: number;
	completionThresholdPercent?: number;
};
export type InstructorSectionGameGradingRuleResponseDto = {
	id: string;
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
	id: string;
	gameTitle: string;
	canCreateInvite: boolean;
	isGradingFinalized: boolean;
	isGradeCalculationPending: boolean;
	publisherVersion: string;
	supportedUntil?: string;
	studentList: InstructorStudentResponseDto[];
	totalStudentCount: number;
	gradingRule?: InstructorSectionGameGradingRuleResponseDto;
	progressStructure?: InstructorProgressStructureResponseDto;
};
export type InstructorSectionResponseDto = {
	section: InstructorSectionListItemResponseDto;
	sectionGameListingList: InstructorSectionGameListingResponseDto[];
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
export type PublisherRevenueReportItemResponseDto = {
	currency: string;
	gameId: string;
	gameTitle: string;
	institutionFundedLicenseCount: number;
	paidAcquisitionCount: number;
	/** Gross paid acquisition amount in minor currency units. */
	paidSalesMinorUnitAmount: number;
	publisherId: string;
	publisherName: string;
};
export type PublisherRevenueTimeSeriesResponseDto = {
	bucketStartAt: string;
	currency: string;
	paidAcquisitionCount: number;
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
	runUrl: string;
	progressStructure?: UserLibraryProgressStructureResponseDto;
};
export type UserLibrarySectionResponseDto = {
	id: string;
	name: string;
	slug: string;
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
	scoreMaximum: number;
	percentage: number | null;
	activityProgress: "unknown" | "in_progress" | "completed";
	gradingProgress: "not_ready" | "pending" | "fully_graded" | "incompatible";
	sectionResultList: UserLibraryGradeSectionResultResponseDto[];
};
export type UserLibraryGradeResultResponseDto = {
	content: UserLibraryGradeResultContentResponseDto;
	createdAt: string;
};
export type UserLibraryItemResponseDto = {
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
};
export type UserLibraryResponseDto = {
	itemList: UserLibraryItemResponseDto[];
};
export type GameLaunchResponseDto = {
	licenseId: string;
	launchUrl: string;
	launchTicket: string;
	gameVersionId: string;
	validForSeconds: number;
};
export type UpdateProfileRequestDto = {
	firstName: string;
	lastName: string;
};
export type GameCheckoutStatusResponseDto = {
	status: "pending" | "fulfilled" | "failed";
	checkoutUrl?: string;
};
export type UserPaymentAttemptResponseDto = {
	id: string;
	gameTitle: string;
	price: object;
	status: GamePaymentAttemptStatus;
	createdAt: string;
	fulfilledAt?: string;
	canRevalidate: boolean;
};
export type UserPaymentAttemptListResponseDto = {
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
	useAdminGetInstitutionListQuery,
	useAdminCreateInstitutionMutation,
	useAdminGetInstitutionByIdQuery,
	useAdminUpdateInstitutionMutation,
	useAdminGetSectionListQuery,
	useAdminCreateSectionMutation,
	useAdminGetSectionByIdQuery,
	useAdminUpdateSectionMutation,
	useAdminCreateSectionGameListingMutation,
	useAdminGetSectionGameListingListQuery,
	useAdminGetSectionGameListingByIdQuery,
	useAdminUpdateSectionGameListingMutation,
	useAdminGetInstructorListQuery,
	useAdminCreateInstructorMutation,
	useAdminGetInstructorByIdQuery,
	useAdminUpdateInstructorMutation,
	useAdminGetPublisherListQuery,
	useAdminCreatePublisherMutation,
	useAdminUpdatePublisherMutation,
	useAdminGetPublisherByIdQuery,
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
	useAdminUpdateTaxonomyTermMutation,
	useAdminGetUserListQuery,
	useAdminGetAcquisitionListQuery,
	useAdminGetAcquisitionReportQuery,
	useAdminGetAcquisitionQuery,
	useAdminGetPaymentAttemptListQuery,
	useAdminGetLicenseListQuery,
	useAdminGetAcquisitionCodeListQuery,
	useAdminGetAcquisitionCodeQuery,
	useAdminCreateAcquisitionCodesMutation,
	useAdminRevokeAcquisitionCodeMutation,
	useAdminGetCourseListQuery,
	useAdminCreateCourseMutation,
	useAdminGetCourseByIdQuery,
	useAdminUpdateCourseMutation,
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
	useSectionGameListingAcquireSectionGameListingMutation,
	useSectionGameListingGetSectionGameListingListQuery,
	useSectionGameListingGetSectionGameListingByIdQuery,
	useStripeWebhookProcessWebhookMutation,
	useHealthAliveQuery,
	useHealthCheckQuery,
	useInstructorGetProfileQuery,
	useInstructorGetSectionListQuery,
	useInstructorGetSectionQuery,
	useInstructorCreateSectionGameGradingRuleMutation,
	useInstructorInvitationGetDetailsQuery,
	useInstructorInvitationAcceptMutation,
	usePublisherGetRevenueQuery,
	useUserGetLibraryQuery,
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
