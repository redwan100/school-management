import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { UserRole } from "@/generated/prisma/client";

export interface AuthState {
  user: {
    id: string;
    email: string;
    name: string;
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
}

const initialState: AuthState = {
  user: {
    id: "cmwjwsyrn000a7wuxt0ikzkz9",
    name: "Dr. Farhan Chowdhury",
    email: "admin@ideal.edu",
    role: "SCHOOL_ADMIN",
    tenantId: "cmwjwsyps00017wux0117ghfk",
    tenantName: "Ideal International School",
    tenantSlug: "ideal-school",
  },
  activeRole: "SCHOOL_ADMIN",
  activeTenantId: "cmwjwsyps00017wux0117ghfk",
  activeTenantSlug: "ideal-school",
  activeTenantName: "Ideal International School",
  isAuthenticated: true,
};

export const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setCredentials: (
      state,
      action: PayloadAction<{
        user: AuthState["user"];
      }>
    ) => {
      state.user = action.payload.user;
      state.isAuthenticated = !!action.payload.user;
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
    },
    switchRole: (state, action: PayloadAction<UserRole>) => {
      state.activeRole = action.payload;
      if (state.user) {
        state.user.role = action.payload;
        // Adjust demo user name and email according to active role for realistic preview
        if (action.payload === "SUPER_ADMIN") {
          state.user.name = "Super Admin (SaaS Owner)";
          state.user.email = "superadmin@edusaas.com";
        } else if (action.payload === "TEACHER") {
          state.user.name = "Professor Abdur Rahim";
          state.user.email = "teacher.rahim@ideal.edu";
        } else if (action.payload === "STUDENT") {
          state.user.name = "Arif Hossain";
          state.user.email = "student.arif@ideal.edu";
        } else if (action.payload === "PARENT") {
          state.user.name = "Kamal Hossain (Guardian)";
          state.user.email = "parent.kamal@ideal.edu";
        } else if (action.payload === "ACCOUNTANT") {
          state.user.name = "Tariqul Islam (CFO)";
          state.user.email = "accounts@ideal.edu";
        } else if (action.payload === "LIBRARIAN") {
          state.user.name = "Nasrin Sultana";
          state.user.email = "library@ideal.edu";
        } else {
          state.user.name = "Dr. Farhan Chowdhury";
          state.user.email = "admin@ideal.edu";
        }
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
    logout: (state) => {
      state.user = null;
      state.isAuthenticated = false;
    },
  },
});

export const { setCredentials, switchRole, switchTenant, logout } = authSlice.actions;
export default authSlice.reducer;
