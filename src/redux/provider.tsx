"use client";

import { useEffect, useState } from "react";
import { Provider } from "react-redux";
import { makeStore, AppStore } from "./store";
import { hydrateAuth } from "./features/authSlice";
import { BrandingProvider } from "@/components/providers/BrandingProvider";

export default function ReduxProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [store] = useState<AppStore>(() => makeStore());

  useEffect(() => {
    store.dispatch(hydrateAuth());
  }, [store]);

  return (
    <Provider store={store}>
      <BrandingProvider>{children}</BrandingProvider>
    </Provider>
  );
}
