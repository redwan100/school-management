import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { UserRole } from "@/generated/prisma/client";

const AUTH_STORAGE_KEY = "school_portal_auth";

export interface AuthState {
  user: {
    id: string;
    email: string;
    name: string;
    avatarUrl?: string | null;
    role: UserRole;
    tenantId: string | null;
    tenantName?: string;
    tenantSlug?: string;
  } | null;
  activeRole: UserRole;
  activeTenantId: string | null;
  activeTenantSlug: string;
  activeTenantName: string;
  isAuthenticated: boolean;
  hydrated: boolean;
}

const initialState: AuthState = {
  user: null,
  activeRole: "STUDENT",
  activeTenantId: null,
  activeTenantSlug: "ideal-school",
  activeTenantName: "Ideal International School",
  isAuthenticated: false,
  hydrated: false,
};

export const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    hydrateAuth: (state) => {
      if (typeof window !== "undefined") {
        try {
          const raw = localStorage.getItem(AUTH_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed?.user?.id) {
              state.user = parsed.user;
              state.isAuthenticated = true;
              state.activeRole = parsed.user.role || "STUDENT";
              state.activeTenantId = parsed.user.tenantId || null;
              if (parsed.user.tenantName) state.activeTenantName = parsed.user.tenantName;
              if (parsed.user.tenantSlug) state.activeTenantSlug = parsed.user.tenantSlug;
            }
          }
        } catch {
          // Ignore malformed localStorage payload
        }
      }
      state.hydrated = true;
    },
    setCredentials: (
      state,
      action: PayloadAction<{
        user: AuthState["user"];
      }>
    ) => {
      state.user = action.payload.user;
      state.isAuthenticated = !!action.payload.user;
      state.hydrated = true;
      if (action.payload.user?.role) {
        state.activeRole = action.payload.user.role;
      }
      if (action.payload.user?.tenantId) {
        state.activeTenantId = action.payload.user.tenantId;
      }
      if (action.payload.user?.tenantSlug) {
        state.activeTenantSlug = action.payload.user.tenantSlug;
      }
      if (action.payload.user?.tenantName) {
        state.activeTenantName = action.payload.user.tenantName;
      }
      if (typeof window !== "undefined" && action.payload.user) {
        try {
          localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ user: action.payload.user }));
        } catch {
          // Ignore storage quota errors
        }
      }
    },
    updateUserProfile: (state, action: PayloadAction<Partial<NonNullable<AuthState["user"]>>>) => {
      if (state.user) {
        state.user = { ...state.user, ...action.payload };
        if (typeof window !== "undefined") {
          try {
            localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ user: state.user }));
          } catch {
            // Ignore storage errors
          }
        }
      }
    },
    switchRole: (state, action: PayloadAction<UserRole>) => {
      state.activeRole = action.payload;
      if (state.user) {
        state.user.role = action.payload;
      }
    },
    switchTenant: (
      state,
      action: PayloadAction<{ id: string; name: string; slug: string }>
    ) => {
      state.activeTenantId = action.payload.id;
      state.activeTenantName = action.payload.name;
      state.activeTenantSlug = action.payload.slug;
      if (state.user) {
        state.user.tenantId = action.payload.id;
        state.user.tenantName = action.payload.name;
        state.user.tenantSlug = action.payload.slug;
      }
    },
    syncTenantName: (state, action: PayloadAction<string>) => {
      const nextName = action.payload?.trim();
      if (!nextName) return;
      state.activeTenantName = nextName;
      if (state.user) {
        state.user.tenantName = nextName;
        if (typeof window !== "undefined") {
          try {
            localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ user: state.user }));
          } catch {
            // Ignore storage errors
          }
        }
      }
    },
    logout: (state) => {
      state.user = null;
      state.isAuthenticated = false;
      state.hydrated = true;
      if (typeof window !== "undefined") {
        try {
          localStorage.removeItem(AUTH_STORAGE_KEY);
        } catch {
          // Ignore storage errors
        }
      }
    },
  },
});

export const { hydrateAuth, setCredentials, updateUserProfile, switchRole, switchTenant, syncTenantName, logout } = authSlice.actions;
export default authSlice.reducer;
