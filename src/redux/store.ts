import { configureStore } from "@reduxjs/toolkit";
import authReducer from "./features/authSlice";
import schoolReducer from "./features/schoolSlice";
import { baseApi } from "./api/baseApi";
import { rtkQueryToastMiddleware } from "./toastMiddleware";

export const makeStore = () => {
  return configureStore({
    reducer: {
      auth: authReducer,
      school: schoolReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware, rtkQueryToastMiddleware),
  });
};

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
