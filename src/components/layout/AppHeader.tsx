"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { switchRole, switchTenant, logout } from "@/redux/features/authSlice";
import { useGetTenantsQuery } from "@/redux/api/baseApi";
import { UserRole } from "@/generated/prisma/client";
import {
  Building2,
  Bell,
  Shield,
  GraduationCap,
  Briefcase,
  Users,
  BookMarked,
  Coins,
  Check,
  ChevronDown,
  LogOut,
  User,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ThemeSwitcher } from "@/components/common/ThemeSwitcher";

const ROLE_OPTIONS: { role: UserRole; label: string; icon: any }[] = [
  { role: "SUPER_ADMIN", label: "Super Admin", icon: Shield },
  { role: "SCHOOL_ADMIN", label: "School Admin", icon: Building2 },
  { role: "TEACHER", label: "Teacher", icon: Briefcase },
  { role: "STUDENT", label: "Student", icon: GraduationCap },
  { role: "PARENT", label: "Parent", icon: Users },
  { role: "ACCOUNTANT", label: "Accountant", icon: Coins },
  { role: "LIBRARIAN", label: "Librarian", icon: BookMarked },
];

export default function AppHeader() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user, activeRole, activeTenantId, activeTenantName, activeTenantSlug } = useAppSelector(
    (state) => state.auth
  );

  const { data: tenantsResponse } = useGetTenantsQuery();
  const tenants = tenantsResponse?.data || [];

  useEffect(() => {
    if (!activeTenantId && tenants.length > 0) {
      const ideal = tenants.find((t: any) => t.slug === activeTenantSlug) || tenants[0];
      dispatch(switchTenant({ id: ideal.id, name: ideal.name, slug: ideal.slug }));
    }
  }, [activeTenantId, tenants, activeTenantSlug, dispatch]);

  const currentRoleMeta = ROLE_OPTIONS.find((r) => r.role === activeRole) || ROLE_OPTIONS[1];
  const RoleIcon = currentRoleMeta.icon;

  const handleLogout = () => {
    dispatch(logout());
    router.push("/login");
  };

  return (
    <header className="h-16 border-b border-border bg-card/80 backdrop-blur-md px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
      {/* Left: Tenant Switcher */}
      <div className="flex items-center gap-3">
        <DropdownMenu>
          <DropdownMenuTrigger className="inline-flex items-center justify-center h-9 px-3 gap-2 border border-border bg-card hover:bg-muted text-foreground font-medium text-xs rounded-lg shadow-xs cursor-pointer outline-none">
            <Building2 className="h-4 w-4 text-primary" />
            <span className="truncate max-w-[160px]">
              {activeRole === "SUPER_ADMIN" ? "All Tenants (Global SaaS)" : activeTenantName}
            </span>
            <ChevronDown className="h-3 w-3 text-muted-foreground opacity-60" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64 p-1 bg-popover text-popover-foreground border-border">
            <DropdownMenuLabel className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              Switch School (Tenant)
            </DropdownMenuLabel>
            <DropdownMenuSeparator className="bg-border" />
            {tenants.map((t: any) => {
              const isSelected = activeTenantId === t.id;
              return (
                <DropdownMenuItem
                  key={t.id}
                  onClick={() => dispatch(switchTenant({ id: t.id, name: t.name, slug: t.slug }))}
                  className="flex items-center justify-between py-2 cursor-pointer hover:bg-accent"
                >
                  <div className="flex flex-col truncate">
                    <span className="font-medium text-xs text-foreground truncate">{t.name}</span>
                    <span className="text-[10px] text-muted-foreground font-mono">{t.slug}.domain.com</span>
                  </div>
                  {isSelected && <Check className="h-4 w-4 text-primary" />}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="hidden md:flex items-center gap-2 pl-2">
          <Badge variant="success" className="text-[10px]">
            PostgreSQL Connected
          </Badge>
          <Badge variant="outline" className="text-[10px] font-mono text-muted-foreground">
            Multi-Tenant Isolation
          </Badge>
        </div>
      </div>

      {/* Right: Role Switcher, Theme Toggle, Notification & Profile */}
      <div className="flex items-center gap-2.5">
        {/* Role Switcher Pill */}
        <DropdownMenu>
          <DropdownMenuTrigger className="inline-flex items-center justify-center h-9 px-3 gap-2 border border-primary/25 bg-primary/10 hover:bg-primary/15 text-primary rounded-lg text-xs font-semibold shadow-xs cursor-pointer outline-none">
            <RoleIcon className="h-3.5 w-3.5" />
            <span>Portal: {currentRoleMeta.label}</span>
            <ChevronDown className="h-3 w-3 opacity-60" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 p-1 bg-popover text-popover-foreground border-border">
            <DropdownMenuLabel className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              Switch Active Portal (RBAC)
            </DropdownMenuLabel>
            <DropdownMenuSeparator className="bg-border" />
            {ROLE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const isSelected = activeRole === opt.role;
              return (
                <DropdownMenuItem
                  key={opt.role}
                  onClick={() => dispatch(switchRole(opt.role))}
                  className="flex items-center justify-between py-2 cursor-pointer text-xs hover:bg-accent"
                >
                  <div className="flex items-center gap-2">
                    <div className="p-1 rounded bg-primary/10 text-primary">
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <span className={isSelected ? "font-semibold text-primary" : "text-foreground"}>
                      {opt.label}
                    </span>
                  </div>
                  {isSelected && <Check className="h-3.5 w-3.5 text-primary" />}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Dedicated 1-Click Theme Switcher (Light / Dark / Auto) */}
        <ThemeSwitcher />

        {/* Notifications */}
        <Button variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground hover:text-foreground relative">
          <Bell className="h-4 w-4" />
          <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-destructive"></span>
        </Button>

        {/* User Profile & Logout Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-2 pl-1 border-l border-border cursor-pointer outline-none">
            <Avatar className="h-8 w-8 border border-border">
              <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
                {user?.name ? user.name.slice(0, 2).toUpperCase() : "AD"}
              </AvatarFallback>
            </Avatar>
            <div className="hidden sm:flex flex-col text-left leading-none">
              <span className="text-xs font-medium text-foreground">{user?.name || "Dr. Farhan"}</span>
              <span className="text-[10px] text-muted-foreground capitalize">{activeRole.toLowerCase().replace("_", " ")}</span>
            </div>
            <ChevronDown className="h-3 w-3 text-muted-foreground opacity-60 hidden sm:block" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 p-1 bg-popover text-popover-foreground border-border">
            <div className="px-3 py-2 border-b border-border">
              <p className="text-xs font-semibold text-foreground truncate">{user?.name}</p>
              <p className="text-[10px] text-muted-foreground truncate">{user?.email}</p>
              <Badge variant="outline" className="text-[9px] mt-1 text-primary border-primary/20">
                {activeRole}
              </Badge>
            </div>
            <DropdownMenuItem
              onClick={() => router.push("/login")}
              className="py-2 cursor-pointer text-xs flex items-center gap-2 hover:bg-accent"
            >
              <User className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Switch Account</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator className="bg-border" />
            <DropdownMenuItem
              onClick={handleLogout}
              className="py-2 cursor-pointer text-xs text-destructive flex items-center gap-2 hover:bg-destructive/10"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
