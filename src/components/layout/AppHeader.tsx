"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { logout } from "@/redux/features/authSlice";
import { baseApi } from "@/redux/api/baseApi";
import {
  Building2,
  Bell,
  Shield,
  GraduationCap,
  Briefcase,
  Users,
  BookMarked,
  Coins,
  ChevronDown,
  LogOut,
  User,
  ExternalLink,
  Menu,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ThemeSwitcher } from "@/components/common/ThemeSwitcher";

const ROLE_META: Record<string, { label: string; icon: any }> = {
  SUPER_ADMIN: { label: "Super Admin", icon: Shield },
  SCHOOL_ADMIN: { label: "School Admin", icon: Building2 },
  TEACHER: { label: "Teacher", icon: Briefcase },
  STUDENT: { label: "Student", icon: GraduationCap },
  PARENT: { label: "Parent", icon: Users },
  ACCOUNTANT: { label: "Accountant", icon: Coins },
  LIBRARIAN: { label: "Librarian", icon: BookMarked },
};

interface AppHeaderProps {
  onNavigate?: (tab: string) => void;
  onOpenMobileMenu?: () => void;
}

export default function AppHeader({ onNavigate, onOpenMobileMenu }: AppHeaderProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user, activeRole, activeTenantName } = useAppSelector((state) => state.auth);

  const currentRoleMeta = ROLE_META[activeRole] || ROLE_META.STUDENT;
  const RoleIcon = currentRoleMeta.icon;
  const schoolName = activeTenantName || "Ideal International School";

  const handleLogout = () => {
    dispatch(logout());
    dispatch(baseApi.util.resetApiState());
    toast.success("Logged out successfully!");
    router.push("/login");
  };

  return (
    <header className="h-16 border-b border-border bg-card/80 backdrop-blur-md px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
      {/* Left: Mobile Menu Trigger + Single Institution Identity */}
      <div className="flex items-center gap-2.5 sm:gap-3">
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
        <div className="inline-flex items-center h-9 px-3 gap-2 border border-border bg-card text-foreground font-semibold text-xs rounded-lg shadow-xs">
          <Building2 className="h-4 w-4 text-primary" />
          <span className="truncate max-w-[140px] sm:max-w-[200px]">{schoolName}</span>
        </div>

        <div className="hidden md:flex items-center gap-2 pl-1">
          <Badge variant="success" className="text-[10px]">
            PostgreSQL Connected
          </Badge>
          <Badge variant="outline" className="text-[10px] text-muted-foreground">
            Private Portal
          </Badge>
        </div>
      </div>

      {/* Right: Public Home Link, Active Role Badge, Theme Toggle & Profile */}
      <div className="flex items-center gap-2.5">
        <Link href="/">
          <Button variant="outline" size="sm" className="h-9 text-xs gap-1.5 cursor-pointer hidden sm:inline-flex">
            <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
            Public Site
          </Button>
        </Link>

        {/* Authenticated Role Pill (Non-mutable from header) */}
        <div className="inline-flex items-center justify-center h-9 px-3 gap-2 border border-primary/25 bg-primary/10 text-primary rounded-lg text-xs font-semibold shadow-xs">
          <RoleIcon className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Role: {currentRoleMeta.label}</span>
        </div>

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
          <DropdownMenuTrigger className="flex items-center gap-2 pl-2 border-l border-border cursor-pointer outline-none">
            <Avatar className="h-8 w-8 border border-border">
              {user?.avatarUrl && (
                <AvatarImage src={user.avatarUrl} alt={user?.name || "User"} />
              )}
              <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
                {user?.name ? user.name.slice(0, 2).toUpperCase() : "US"}
              </AvatarFallback>
            </Avatar>
            <div className="hidden sm:flex flex-col text-left leading-none">
              <span className="text-xs font-medium text-foreground">{user?.name || "Portal User"}</span>
              <span className="text-[10px] text-muted-foreground capitalize">
                {activeRole.toLowerCase().replace("_", " ")}
              </span>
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
              onClick={() => onNavigate?.("profile")}
              className="py-2 cursor-pointer text-xs flex items-center gap-2 hover:bg-accent"
            >
              <User className="h-3.5 w-3.5 text-muted-foreground" />
              <span>{activeRole === "STUDENT" ? "My Information" : "My Profile"}</span>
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
