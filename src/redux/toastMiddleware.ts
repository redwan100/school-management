import { isFulfilled, isRejectedWithValue, type Middleware } from "@reduxjs/toolkit";
import toast from "react-hot-toast";

const SKIPPED_MUTATIONS = new Set(["login"]);

function getFallbackSuccessMessage(endpointName?: string): string {
  if (!endpointName) return "Changes saved successfully!";
  const lower = endpointName.toLowerCase();
  if (lower.startsWith("delete")) return "Record deleted successfully!";
  if (lower.startsWith("update")) return "Record updated successfully!";
  if (lower.startsWith("create") || lower.startsWith("add")) return "Record created successfully!";
  return "Operation completed successfully!";
}

/**
 * Global RTK Query middleware that surfaces top-right react-hot-toast
 * notifications whenever a create, update, or delete mutation resolves.
 */
export const rtkQueryToastMiddleware: Middleware = () => (next) => (action: any) => {
  if (typeof window !== "undefined" && action?.meta?.arg?.type === "mutation") {
    const endpointName: string | undefined = action.meta.arg.endpointName;

    if (!endpointName || !SKIPPED_MUTATIONS.has(endpointName)) {
      if (isFulfilled(action)) {
        const payload = action.payload as { success?: boolean; message?: string } | undefined;
        if (payload?.success === false) {
          toast.error(payload.message || "Operation failed.");
        } else {
          toast.success(payload?.message || getFallbackSuccessMessage(endpointName));
        }
      } else if (isRejectedWithValue(action)) {
        const payload = action.payload as { data?: { message?: string } } | undefined;
        const message =
          payload?.data?.message ||
          action.error?.message ||
          "Operation failed. Please try again.";
        toast.error(message);
      }
    }
  }

  return next(action);
};
