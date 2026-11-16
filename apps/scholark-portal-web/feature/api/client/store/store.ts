import {
	configureStore,
	isRejectedWithValue,
	type Middleware
} from "@reduxjs/toolkit";

import { api } from "../api/api-base";
import { generatedApi } from "../api/generated-api";

const sessionExpirationMiddleware: Middleware = (store) => (next) => (action) => {
	const result = next(action);
	if (isRejectedWithValue(action) && action.type.startsWith(`${api.reducerPath}/`) && typeof action.payload === "object" && action.payload !== null && "status" in action.payload && action.payload.status === 401) {
		const request = action.meta.arg;
		if (typeof request === "object" && request !== null && "endpointName" in request && typeof request.endpointName === "string") {
			const endpointName = request.endpointName;
			const isSessionFailure = endpointName === "authGetSession" || endpointName === "authLogout" || (!endpointName.startsWith("auth") && !endpointName.startsWith("admin"));
			if (isSessionFailure && generatedApi.endpoints.authGetSession.select()(store.getState()).data) {
				store.dispatch(api.util.resetApiState());
			}
		}
	}
	return result;
};

export function makeStore() {
	return configureStore({
		reducer: { [api.reducerPath]: api.reducer },
		middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(api.middleware, sessionExpirationMiddleware),
	});
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
