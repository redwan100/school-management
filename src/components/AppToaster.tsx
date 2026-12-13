"use client";

import { Toaster } from "react-hot-toast";

export function AppToaster() {
  return (
    <Toaster
      position="top-right"
      gutter={10}
      containerStyle={{
        top: 18,
        right: 18,
        zIndex: 9999,
      }}
      toastOptions={{
        duration: 3500,
        style: {
          background: "var(--card)",
          color: "var(--card-foreground)",
          border: "1px solid var(--border)",
          borderRadius: "12px",
          padding: "10px 14px",
          fontSize: "12px",
          fontWeight: 500,
          maxWidth: "380px",
          boxShadow:
            "0 12px 28px -6px oklch(0 0 0 / 0.14), 0 4px 10px -4px oklch(0 0 0 / 0.08)",
        },
        success: {
          iconTheme: {
            primary: "var(--chart-2)",
            secondary: "var(--card)",
          },
        },
        error: {
          iconTheme: {
            primary: "var(--destructive)",
            secondary: "var(--card)",
          },
          // style: {
          //   border: "0.1px solid var(--destructive)",
          // },
        },
      }}
    />
  );
}
