import { api } from "../../../api/client/api/api-base";
import { generatedApi } from "../../../api/client/api/generated-api";
import type { AppDispatch } from "../../../api/client/store/store";

export function refreshUserAccess(dispatch: AppDispatch) {
	dispatch(api.util.invalidateTags(["Library"]));
	void dispatch(generatedApi.endpoints.authGetSession.initiate(undefined, { forceRefetch: true, subscribe: false }));
}