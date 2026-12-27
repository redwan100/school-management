"use client";

import { useTransitionRouter as useRouter } from "@/components/providers/PageTransitionProvider";
import toast from "react-hot-toast";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { logout } from "@/redux/features/authSlice";
import { baseApi } from "@/redux/api/baseApi";
import {
  Bell,
  ChevronDown,
  LogOut,
  User,
  Menu,
  ShieldCheck,
  Settings,
  ChevronRight,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ThemeSwitcher } from "@/components/common/ThemeSwitcher";

interface AppHeaderProps {
  onNavigate?: (tab: string) => void;
  onOpenMobileMenu?: () => void;
}

export default function AppHeader({ onNavigate, onOpenMobileMenu }: AppHeaderProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user, activeRole } = useAppSelector((state) => state.auth);
  const canManageSettings = activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN";
  const formattedRole = activeRole
    .toLowerCase()
    .split("_")
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ""))
    .join(" ");

  const handleLogout = () => {
    dispatch(logout());
    dispatch(baseApi.util.resetApiState());
    toast.success("Logged out successfully!");
    router.push("/login");
  };

  return (
    <header
      data-vt-region="header"
      className="h-16 border-b border-border bg-card/80 backdrop-blur-md px-6 flex items-center justify-between gap-4 sticky top-0 z-30"
    >
      {/* Left: Mobile Menu Trigger */}
      <div className="flex items-center">
        {onOpenMobileMenu && (
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="md:hidden h-9 w-9 rounded-lg border-border bg-card text-foreground cursor-pointer shrink-0"
          >
            <Menu className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Right: Theme Toggle, Notifications & Profile */}
      <div className="flex items-center gap-2.5">
        {/* Dedicated 1-Click Theme Switcher */}
        <ThemeSwitcher />

        {/* Notifications */}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => onNavigate?.("notices")}
          className="h-9 w-9 text-muted-foreground hover:text-foreground relative cursor-pointer"
          title="View Notice Board"
        >
          <Bell className="h-4 w-4" />
          <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-destructive"></span>
        </Button>

        {/* User Profile & Logout Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-2.5 pl-2.5 pr-2 py-1.5 ml-0.5 rounded-xl border border-transparent hover:border-border/80 hover:bg-muted/40 transition-all cursor-pointer outline-none">
            <div className="relative">
              <Avatar className="h-8 w-8 border border-primary/25 ring-2 ring-primary/10">
                {user?.avatarUrl && (
                  <AvatarImage src={user.avatarUrl} alt={user?.name || "User"} />
                )}
                <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
                  {user?.name ? user.name.slice(0, 2).toUpperCase() : "US"}
                </AvatarFallback>
              </Avatar>
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-card" />
            </div>
            <div className="hidden sm:flex flex-col text-left leading-none gap-0.5">
              <span className="text-xs font-semibold text-foreground">{user?.name || "Portal User"}</span>
              <span className="text-[10px] text-muted-foreground">
                {formattedRole}
              </span>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground opacity-70 hidden sm:block" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            sideOffset={8}
            className="w-72 p-1.5 rounded-2xl bg-popover/95 backdrop-blur-xl text-popover-foreground border border-border/85 shadow-xl"
          >
            {/* Branded User Identity Header */}
            <div className="p-3 rounded-xl bg-gradient-to-br from-primary/10 via-primary/[0.04] to-transparent border border-primary/15 mb-1.5">
              <div className="flex items-center gap-3">
                <div className="relative shrink-0">
                  <Avatar className="h-10 w-10 border border-primary/25 ring-2 ring-background shadow-xs">
                    {user?.avatarUrl && (
                      <AvatarImage src={user.avatarUrl} alt={user?.name || "User"} />
                    )}
                    <AvatarFallback className="bg-primary text-primary-foreground text-xs font-bold">
                      {user?.name ? user.name.slice(0, 2).toUpperCase() : "US"}
                    </AvatarFallback>
                  </Avatar>
                  <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-background" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-foreground truncate">
                    {user?.name || "Portal User"}
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                    {user?.email}
                  </p>
                  <span className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/12 text-primary border border-primary/20 text-[10px] font-semibold">
                    <ShieldCheck className="h-3 w-3 shrink-0" />
                    {formattedRole}
                  </span>
                </div>
              </div>
            </div>

            {/* Menu Actions */}
            <div className="space-y-0.5">
              <DropdownMenuItem
                onClick={() => onNavigate?.("profile")}
                className="rounded-xl px-2.5 py-2 cursor-pointer flex items-center justify-between gap-2 hover:bg-accent/70 focus:bg-accent/70 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="h-7 w-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <User className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-foreground block leading-tight">
                      {activeRole === "STUDENT" ? "My Information" : "My Profile"}
                    </span>
                    <span className="text-[10px] text-muted-foreground block truncate">
                      Account &amp; personal details
                    </span>
                  </div>
                </div>
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/70 shrink-0" />
              </DropdownMenuItem>

              {canManageSettings && (
                <DropdownMenuItem
                  onClick={() => onNavigate?.("settings")}
                  className="rounded-xl px-2.5 py-2 cursor-pointer flex items-center justify-between gap-2 hover:bg-accent/70 focus:bg-accent/70 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="h-7 w-7 rounded-lg bg-chart-2/12 text-chart-2 flex items-center justify-center shrink-0">
                      <Settings className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-foreground block leading-tight">
                        Institute Settings
                      </span>
                      <span className="text-[10px] text-muted-foreground block truncate">
                        Branding, logo &amp; theme color
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/70 shrink-0" />
                </DropdownMenuItem>
              )}
            </div>

            <DropdownMenuSeparator className="my-1.5 bg-border/70" />

            <DropdownMenuItem
              onClick={handleLogout}
              className="rounded-xl px-2.5 py-2 cursor-pointer flex items-center gap-2.5 text-destructive hover:bg-destructive/10 focus:bg-destructive/10 focus:text-destructive transition-colors"
            >
              <span className="h-7 w-7 rounded-lg bg-destructive/12 text-destructive flex items-center justify-center shrink-0">
                <LogOut className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <span className="text-xs font-semibold block leading-tight">Sign Out</span>
                <span className="text-[10px] text-destructive/80 block">
                  End active session
                </span>
              </div>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
