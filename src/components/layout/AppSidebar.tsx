"use client";

import { useEffect, useRef, useState } from "react";
import { TransitionLink as Link } from "@/components/providers/PageTransitionProvider";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useAppSelector } from "@/redux/hooks";
import {
  LayoutDashboard,
  GraduationCap,
  Users,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  Receipt,
  Library,
  ShieldCheck,
  CalendarDays,
  Coins,
  MessageSquare,
  Bell,
  UserCircle,
  ExternalLink,
  Award,
  CheckCircle2,
  Plus,
  FileSpreadsheet,
  Layers,
  Wallet,
  Newspaper,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/common/BrandLogo";
import { useInstitutionBranding } from "@/components/providers/BrandingProvider";
import { ThemeSwitcher } from "@/components/common/ThemeSwitcher";
import { Button } from "@/components/ui/button";
import { CreateClassModal } from "@/components/modules/CreateClassModal";
import { getRouteForTab } from "@/lib/portal-routes";

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavGroup {
  key: string;
  title: string;
  items: NavItem[];
}

interface AppSidebarProps {
  currentTab: string;
  onTabChange?: (tab: string) => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

gsap.registerPlugin(useGSAP);

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
  );
}

interface SidebarNavLinkProps {
  item: NavItem;
  isActive: boolean;
  collapsed: boolean;
  onSelect: () => void;
}

function SidebarNavLink({
  item,
  isActive,
  collapsed,
  onSelect,
}: SidebarNavLinkProps) {
  const linkRef = useRef<HTMLAnchorElement | null>(null);
  const iconWrapRef = useRef<HTMLSpanElement | null>(null);
  const Icon = item.icon;
  const href = getRouteForTab(item.id);

  const handleMouseEnter = () => {
    if (prefersReducedMotion()) return;
    if (linkRef.current) {
      gsap.to(linkRef.current, {
        x: collapsed ? 0 : 4,
        y: collapsed ? -1 : 0,
        duration: 0.22,
        ease: "power2.out",
        overwrite: "auto",
      });
    }
    if (iconWrapRef.current) {
      gsap.to(iconWrapRef.current, {
        scale: 1.15,
        rotation: collapsed ? 0 : -6,
        duration: 0.24,
        ease: "back.out(2.2)",
        overwrite: "auto",
      });
    }
  };

  const handleMouseLeave = () => {
    if (prefersReducedMotion()) return;
    if (linkRef.current) {
      gsap.to(linkRef.current, {
        x: 0,
        y: 0,
        duration: 0.2,
        ease: "power2.out",
        overwrite: "auto",
      });
    }
    if (iconWrapRef.current) {
      gsap.to(iconWrapRef.current, {
        scale: 1,
        rotation: 0,
        duration: 0.2,
        ease: "power2.out",
        overwrite: "auto",
      });
    }
  };

  if (collapsed) {
    return (
      <Link
        ref={linkRef}
        href={href}
        title={item.label}
        aria-label={item.label}
        aria-current={isActive ? "page" : undefined}
        onClick={onSelect}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={`w-full h-9 flex items-center justify-center rounded-lg transition-colors duration-150 cursor-pointer relative ${
          isActive
            ? "bg-primary/12 text-primary shadow-2xs"
            : "text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
        }`}
      >
        <span ref={iconWrapRef} className="inline-flex items-center justify-center">
          <Icon
            className={`h-4 w-4 shrink-0 ${
              isActive ? "text-primary" : "text-muted-foreground"
            }`}
          />
        </span>
        {isActive && (
          <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-primary" />
        )}
      </Link>
    );
  }

  return (
    <Link
      ref={linkRef}
      href={href}
      aria-current={isActive ? "page" : undefined}
      onClick={onSelect}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`sidebar-nav-item w-full h-9 flex items-center gap-2.5 px-3 rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer ${
        isActive
          ? "bg-primary/10 text-primary font-semibold"
          : "text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
      }`}
    >
      <span ref={iconWrapRef} className="inline-flex items-center justify-center shrink-0">
        <Icon
          className={`h-4 w-4 shrink-0 ${
            isActive ? "text-primary" : "text-muted-foreground"
          }`}
        />
      </span>
      <span className="flex-1 text-left truncate">{item.label}</span>
      {isActive && <div className="h-1.5 w-1.5 rounded-full bg-primary" />}
    </Link>
  );
}

interface SidebarNavGroupProps {
  group: NavGroup;
  isOpen: boolean;
  currentTab: string;
  onToggle: () => void;
  onSelectItem: (tabId: string) => void;
}

function SidebarNavGroup({
  group,
  isOpen,
  currentTab,
  onToggle,
  onSelectItem,
}: SidebarNavGroupProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const chevronRef = useRef<SVGSVGElement | null>(null);
  const isFirstMountRef = useRef(true);
  const hasActiveInGroup = group.items.some((item) => item.id === currentTab);

  useGSAP(
    () => {
      const content = contentRef.current;
      const chevron = chevronRef.current;
      if (!content) return;

      if (isFirstMountRef.current || prefersReducedMotion()) {
        isFirstMountRef.current = false;
        gsap.set(content, {
          height: isOpen ? "auto" : 0,
          opacity: isOpen ? 1 : 0,
        });
        if (chevron) {
          gsap.set(chevron, { rotation: isOpen ? 0 : -90 });
        }
        return;
      }

      if (chevron) {
        gsap.to(chevron, {
          rotation: isOpen ? 0 : -90,
          duration: 0.28,
          ease: "power2.out",
          overwrite: "auto",
        });
      }

      if (isOpen) {
        gsap.killTweensOf(content);
        gsap.fromTo(
          content,
          { height: content.offsetHeight, opacity: Number(gsap.getProperty(content, "opacity")) || 0 },
          {
            height: "auto",
            opacity: 1,
            duration: 0.34,
            ease: "power3.out",
            overwrite: "auto",
          }
        );

        const items = content.querySelectorAll(".sidebar-nav-item");
        if (items.length > 0) {
          gsap.fromTo(
            items,
            { y: -6, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.24,
              stagger: 0.025,
              ease: "power2.out",
              clearProps: "transform",
              overwrite: "auto",
            }
          );
        }
      } else {
        gsap.killTweensOf(content);
        gsap.to(content, {
          height: 0,
          opacity: 0,
          duration: 0.26,
          ease: "power2.inOut",
          overwrite: "auto",
        });
      }
    },
    { dependencies: [isOpen], scope: wrapperRef }
  );

  return (
    <div ref={wrapperRef} className="space-y-1">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        onMouseEnter={() => {
          if (prefersReducedMotion() || !chevronRef.current) return;
          gsap.to(chevronRef.current, { scale: 1.15, duration: 0.18, ease: "power2.out" });
        }}
        onMouseLeave={() => {
          if (prefersReducedMotion() || !chevronRef.current) return;
          gsap.to(chevronRef.current, { scale: 1, duration: 0.18, ease: "power2.out" });
        }}
        className="w-full px-3 py-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground hover:bg-sidebar-accent/40 transition-colors cursor-pointer rounded-md"
      >
        <span className="flex items-center gap-1.5 truncate">
          {group.title}
          {!isOpen && hasActiveInGroup && (
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
          )}
        </span>
        <ChevronDown ref={chevronRef} className="h-3.5 w-3.5 shrink-0" />
      </button>

      <div
        ref={contentRef}
        aria-hidden={!isOpen}
        className={`overflow-hidden ${isOpen ? "" : "pointer-events-none"}`}
      >
        <div className="space-y-0.5 pt-0.5">
          {group.items.map((item) => (
            <SidebarNavLink
              key={item.id}
              item={item}
              isActive={currentTab === item.id}
              collapsed={false}
              onSelect={() => onSelectItem(item.id)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function AppSidebar({
  currentTab,
  onTabChange,
  mobileOpen = false,
  onMobileClose,
}: AppSidebarProps) {
  const { activeRole, activeTenantName } = useAppSelector((state) => state.auth);
  const { branding } = useInstitutionBranding();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    core: true,
    academics: true,
    finance: true,
    community: true,
  });
  const [showCreateClass, setShowCreateClass] = useState(false);
  const desktopAsideRef = useRef<HTMLElement | null>(null);
  const isInitialWidthRef = useRef(true);

  useGSAP(
    () => {
      const aside = desktopAsideRef.current;
      if (!aside) return;
      const targetWidth = isCollapsed ? 74 : 256;
      if (isInitialWidthRef.current || prefersReducedMotion()) {
        isInitialWidthRef.current = false;
        gsap.set(aside, { width: targetWidth });
        return;
      }
      gsap.to(aside, {
        width: targetWidth,
        duration: 0.32,
        ease: "power3.inOut",
        overwrite: "auto",
      });
    },
    { dependencies: [isCollapsed] }
  );

  useEffect(() => {
    let timerId: ReturnType<typeof setTimeout> | null = null;
    try {
      const saved = window.localStorage.getItem("sms_sidebar_collapsed");
      if (saved === "true") {
        timerId = setTimeout(() => setIsCollapsed(true), 0);
      }
    } catch {
      // ignore storage errors
    }
    return () => {
      if (timerId) clearTimeout(timerId);
    };
  }, []);

  const toggleCollapsed = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("sms_sidebar_collapsed", String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleGroup = (key: string) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [key]: !(prev[key] ?? true),
    }));
  };

  const getNavGroups = (): NavGroup[] => {
    const overviewGroup: NavGroup = {
      key: "core",
      title: "Overview & People",
      items: [{ id: "overview", label: "Dashboard", icon: LayoutDashboard }],
    };

    if (activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN") {
      return [
        {
          key: "core",
          title: "Core & People",
          items: [
            { id: "overview", label: "Dashboard", icon: LayoutDashboard },
            { id: "students", label: "Students & Admissions", icon: GraduationCap },
            { id: "staff", label: "Staff & Faculty", icon: Users },
            { id: "attendance", label: "Attendance Management", icon: CalendarCheck },
            { id: "payroll", label: "HR & Staff Payroll", icon: Coins },
            { id: "leaves", label: "Leave Approvals", icon: CalendarDays },
          ],
        },
        {
          key: "academics",
          title: "Academics & Exams",
          items: [
            { id: "academics", label: "Classes & Routine", icon: BookOpen },
            { id: "subjects", label: "Classes & Subjects", icon: Layers },
            { id: "lessons", label: "Lesson Planning", icon: BookOpen },
            { id: "question-builder", label: "Question Builder", icon: FileSpreadsheet },
            { id: "question-papers", label: "Question Papers", icon: CheckCircle2 },
            { id: "exams", label: "Exams & Marksheet", icon: Award },
            { id: "exam-routine", label: "Exam Routine", icon: CalendarClock },
            { id: "results", label: "Result Sheets", icon: FileSpreadsheet },
          ],
        },
        {
          key: "finance",
          title: "Finance & Campus",
          items: [
            { id: "fees", label: "Class Fees", icon: Wallet },
            { id: "finance", label: "Fees & Invoices", icon: Receipt },
            { id: "expenses", label: "Expense Tracker", icon: Coins },
            { id: "library", label: "Library & Transport", icon: Library },
          ],
        },
        {
          key: "community",
          title: "Communication & Account",
          items: [
            { id: "notices", label: "Notice Board", icon: Bell },
            { id: "blogs", label: "Campus Blogs", icon: Newspaper },
            { id: "messages", label: "Consultation & Chat", icon: MessageSquare },
            { id: "profile", label: "My Profile", icon: UserCircle },
            { id: "settings", label: "Institute Settings", icon: Settings },
            { id: "security", label: "Access & Security", icon: ShieldCheck },
          ],
        },
      ];
    }

    if (activeRole === "TEACHER") {
      return [
        {
          key: "core",
          title: "Overview & Profile",
          items: [
            { id: "overview", label: "Dashboard", icon: LayoutDashboard },
            { id: "profile", label: "My Profile (Edit)", icon: UserCircle },
            { id: "attendance", label: "Student Attendance", icon: CalendarCheck },
          ],
        },
        {
          key: "academics",
          title: "Teaching & Exams",
          items: [
            { id: "routine", label: "Class Timetable", icon: BookOpen },
            { id: "homework", label: "Homework", icon: GraduationCap },
            { id: "lessons", label: "Lesson Planning", icon: BookOpen },
            { id: "question-builder", label: "Question Builder", icon: FileSpreadsheet },
            { id: "question-papers", label: "Question Papers", icon: CheckCircle2 },
            { id: "exams", label: "Exams & Results", icon: Award },
            { id: "exam-routine", label: "Exam Routine", icon: CalendarClock },
            { id: "results", label: "Result Sheets", icon: FileSpreadsheet },
          ],
        },
        {
          key: "community",
          title: "HR & Communication",
          items: [
            { id: "leaves", label: "Leave Status", icon: CalendarDays },
            { id: "payroll", label: "My Payslips", icon: Coins },
            { id: "expenses", label: "Expense Claims & Budget", icon: Wallet },
            { id: "messages", label: "Parent Consultation", icon: MessageSquare },
            { id: "notices", label: "Notice Board", icon: Bell },
            { id: "blogs", label: "Campus Blogs", icon: Newspaper },
          ],
        },
      ];
    }

    if (activeRole === "STUDENT" || activeRole === "PARENT") {
      return [
        {
          key: "core",
          title: "Overview & Profile",
          items: [
            { id: "overview", label: "Dashboard", icon: LayoutDashboard },
            { id: "profile", label: "My Information", icon: UserCircle },
            { id: "attendance", label: "My Attendance", icon: CalendarCheck },
          ],
        },
        {
          key: "academics",
          title: "Academics & Exams",
          items: [
            { id: "routine", label: "Class Routine", icon: BookOpen },
            { id: "homework", label: "Homework", icon: GraduationCap },
            { id: "exams", label: "Exam Marksheet", icon: Award },
            { id: "exam-routine", label: "Exam Routine", icon: CalendarClock },
            { id: "results", label: "My Result Sheets", icon: FileSpreadsheet },
          ],
        },
        {
          key: "community",
          title: "Fees & Campus",
          items: [
            { id: "fees", label: "My Class Fees", icon: Wallet },
            { id: "finance", label: "Fee Statements", icon: Receipt },
            ...(activeRole === "PARENT"
              ? [{ id: "messages", label: "Teacher Chat", icon: MessageSquare }]
              : []),
            { id: "notices", label: "Notice Board", icon: Bell },
            { id: "blogs", label: "Campus Blogs", icon: Newspaper },
            { id: "library", label: "Library Catalog", icon: Library },
          ],
        },
      ];
    }

    return [
      overviewGroup,
      {
        key: "finance",
        title: "Operations & Accounts",
        items: [
          { id: "profile", label: "My Profile", icon: UserCircle },
          { id: "fees", label: "Class Fees", icon: Wallet },
          { id: "finance", label: "Accounts & Fees", icon: Receipt },
          ...(activeRole === "ACCOUNTANT"
            ? [{ id: "expenses", label: "Expense Tracker", icon: Coins }]
            : []),
          { id: "payroll", label: "Staff Payroll", icon: Coins },
          { id: "library", label: "Library & Transport", icon: Library },
          { id: "notices", label: "Notices", icon: Bell },
          { id: "blogs", label: "Campus Blogs", icon: Newspaper },
        ],
      },
    ];
  };

  const navGroups = getNavGroups();
  const schoolName = branding.name || activeTenantName || "Ideal International School";
  const canCreateClass = activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN";

  const renderSidebarBody = (collapsed: boolean, isMobileDrawer: boolean) => (
    <>
      <div className="flex-1 overflow-y-auto">
        {/* Brand Header with Collapse / Expand Toggle */}
        <div
          className={`h-16 flex items-center border-b border-border sticky top-0 bg-sidebar z-10 ${
            collapsed ? "justify-center px-2" : "justify-between gap-2 px-4"
          }`}
        >
          <div className={`flex items-center gap-2.5 min-w-0 ${collapsed ? "justify-center" : ""}`}>
            <div title={collapsed ? schoolName : undefined}>
              <BrandLogo
                logoUrl={branding.logoUrl}
                schoolName={schoolName}
                className="h-8 w-8 rounded-lg"
                iconClassName="h-4 w-4"
              />
            </div>
            {!collapsed && (
              <div className="flex flex-col min-w-0">
                <span className="font-semibold text-xs tracking-tight text-foreground truncate">
                  {schoolName}
                </span>
                <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Institutional Portal
                </span>
              </div>
            )}
          </div>

          {isMobileDrawer ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onMobileClose}
              aria-label="Close navigation"
              className="h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={toggleCollapsed}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className={`h-8 w-8 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 cursor-pointer shrink-0 ${
                collapsed ? "hidden" : "inline-flex"
              }`}
            >
              <PanelLeftClose className="h-4 w-4" />
            </Button>
          )}
        </div>

        {/* Expand button row when collapsed on desktop */}
        {!isMobileDrawer && collapsed && (
          <div className="px-2 pt-3 flex justify-center">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              onClick={toggleCollapsed}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="h-8 w-full rounded-lg border-border/80 text-muted-foreground hover:text-primary hover:border-primary/35 hover:bg-primary/8 cursor-pointer"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </Button>
          </div>
        )}

        {/* Role Clearance Badge & Create Class CTA */}
        <div className={`${collapsed ? "px-2 pt-2.5" : "px-4 pt-4"} space-y-2.5`}>
          {!collapsed && (
            <div className="px-3 py-2 rounded-lg bg-sidebar-accent/50 border border-sidebar-border flex items-center justify-between">
              <div className="flex flex-col truncate">
                <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">
                  Access Level
                </span>
                <span className="text-xs font-medium text-foreground truncate">
                  {activeRole === "SUPER_ADMIN"
                    ? "Full Admin Control"
                    : activeRole === "TEACHER"
                    ? "Faculty (Profile Edit)"
                    : activeRole === "STUDENT" || activeRole === "PARENT"
                    ? "Student (Read-Only)"
                    : activeRole.replace("_", " ")}
                </span>
              </div>
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-semibold">
                {activeRole}
              </span>
            </div>
          )}

          {canCreateClass && (
            <Button
              type="button"
              size="sm"
              onClick={() => setShowCreateClass(true)}
              title={collapsed ? "Create Class" : undefined}
              className={`w-full h-8 rounded-lg text-xs font-medium justify-center gap-1.5 shadow-xs cursor-pointer ${
                collapsed ? "px-0" : ""
              }`}
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              {!collapsed && <span>Create Class</span>}
            </Button>
          )}
        </div>

        {/* Navigation Section (Expandable Groups on Full Sidebar, Clean Icon Rail when Collapsed) */}
        <div className={`${collapsed ? "px-2 py-3 space-y-1.5" : "p-3 space-y-2.5 mt-1"}`}>
          {collapsed
            ? navGroups
                .flatMap((g) => g.items)
                .map((item) => (
                  <SidebarNavLink
                    key={item.id}
                    item={item}
                    isActive={currentTab === item.id}
                    collapsed={true}
                    onSelect={() => onTabChange?.(item.id)}
                  />
                ))
            : navGroups.map((group) => (
                <SidebarNavGroup
                  key={group.key}
                  group={group}
                  isOpen={expandedGroups[group.key] ?? true}
                  currentTab={currentTab}
                  onToggle={() => toggleGroup(group.key)}
                  onSelectItem={(tabId) => {
                    onTabChange?.(tabId);
                    if (isMobileDrawer) onMobileClose?.();
                  }}
                />
              ))}
        </div>
      </div>

      {/* Footer Info */}
      <div className={`${collapsed ? "p-2.5" : "p-4"} border-t border-border space-y-3 bg-sidebar`}>
        <Link
          href="/"
          title={collapsed ? "Public School Website" : undefined}
          className={`flex items-center rounded-lg border border-border bg-card hover:bg-muted text-xs font-medium text-foreground transition-colors ${
            collapsed ? "justify-center p-2" : "justify-between px-3 py-2"
          }`}
        >
          {!collapsed && <span>Public School Website</span>}
          <ExternalLink className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        </Link>

        {collapsed ? (
          <div className="flex justify-center">
            <ThemeSwitcher compact />
          </div>
        ) : (
          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-muted-foreground font-medium">Theme</span>
            <ThemeSwitcher />
          </div>
        )}
      </div>
    </>
  );

  return (
    <>
      {/* Desktop Expandable / Collapsible Sidebar */}
      <aside
        ref={desktopAsideRef}
        data-vt-region="sidebar"
        className="hidden md:flex w-64 border-r border-border bg-sidebar text-sidebar-foreground flex-col justify-between shrink-0 select-none overflow-hidden"
      >
        {renderSidebarBody(isCollapsed, false)}
      </aside>

      {/* Mobile Slide-Over Drawer Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={onMobileClose}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full border-r border-border bg-sidebar text-sidebar-foreground flex flex-col justify-between select-none shadow-2xl animate-in slide-in-from-left duration-200">
            {renderSidebarBody(false, true)}
          </aside>
        </div>
      )}

      {canCreateClass && (
        <CreateClassModal open={showCreateClass} onOpenChange={setShowCreateClass} />
      )}
    </>
  );
}
