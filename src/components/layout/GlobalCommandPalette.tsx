"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  Award,
  Bell,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  Clock,
  Coins,
  Compass,
  FileSpreadsheet,
  GraduationCap,
  History,
  Layers,
  LayoutDashboard,
  Library,
  Loader2,
  MessageSquare,
  Newspaper,
  PlusCircle,
  Receipt,
  Settings,
  ShieldCheck,
  Sparkles,
  UserCircle,
  Users,
  Wallet,
  CornerDownLeft,
  type LucideIcon,
} from "lucide-react";
import { useAppSelector } from "@/redux/hooks";
import { useTransitionRouter } from "@/components/providers/PageTransitionProvider";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { Badge } from "@/components/ui/badge";
import { getRouteForTab, isRoleAuthorizedForTab, type PortalTab } from "@/lib/portal-routes";
import type { SearchResponsePayload, SearchResultItem } from "@/app/api/search/route";

interface QuickActionDef {
  id: string;
  label: string;
  subtitle: string;
  tab: PortalTab;
  href?: string;
  roles: string[];
  icon: LucideIcon;
  shortcut?: string;
}

interface NavDef {
  tab: PortalTab;
  label: string;
  keywords: string[];
  icon: LucideIcon;
}

interface RecentVisitItem {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  badge?: string;
  tab?: string;
}

const EMPTY_SEARCH_DATA: SearchResponsePayload = {
  students: [],
  staff: [],
  invoices: [],
  classes: [],
  exams: [],
};

const QUICK_ACTIONS: QuickActionDef[] = [
  {
    id: "qa-add-student",
    label: "Add Student",
    subtitle: "Admit a new student into a class & section",
    tab: "students",
    roles: ["SUPER_ADMIN", "SCHOOL_ADMIN"],
    icon: GraduationCap,
  },
  {
    id: "qa-mark-attendance",
    label: "Mark Attendance",
    subtitle: "Record daily student or staff attendance",
    tab: "attendance",
    roles: ["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"],
    icon: CalendarCheck,
  },
  {
    id: "qa-create-invoice",
    label: "Create Invoice",
    subtitle: "Generate student fee invoices & record payments",
    tab: "finance",
    roles: ["SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT"],
    icon: Receipt,
  },
  {
    id: "qa-class-fees",
    label: "Manage Class Fees",
    subtitle: "Configure fee schedules and send fee notices",
    tab: "fees",
    roles: ["SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT"],
    icon: Wallet,
  },
  {
    id: "qa-exam-marks",
    label: "Enter Exam Marks",
    subtitle: "Manage examinations & publish scorecards",
    tab: "exams",
    roles: ["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"],
    icon: Award,
  },
  {
    id: "qa-ai-lesson",
    label: "AI Lesson Plan & Question Builder",
    subtitle: "Generate bilingual lesson plans or question papers",
    tab: "lessons",
    roles: ["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"],
    icon: Sparkles,
  },
  {
    id: "qa-question-studio",
    label: "Question Paper Studio (WYSIWYG)",
    subtitle: "Design multi-column printable exam papers & answer keys",
    tab: "question-builder",
    roles: ["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"],
    icon: FileSpreadsheet,
  },
  {
    id: "qa-expense",
    label: "Record Expense or Claim",
    subtitle: "Submit operational expenses or departmental claims",
    tab: "expenses",
    roles: ["SUPER_ADMIN", "SCHOOL_ADMIN", "ACCOUNTANT", "TEACHER"],
    icon: Coins,
  },
  {
    id: "qa-notice",
    label: "Publish Campus Notice",
    subtitle: "Broadcast circular or announcement to campus",
    tab: "notices",
    roles: ["SUPER_ADMIN", "SCHOOL_ADMIN"],
    icon: Bell,
  },
  {
    id: "qa-audit-logs",
    label: "View Audit Logs",
    subtitle: "Inspect security trail and sensitive edits",
    tab: "security",
    roles: ["SUPER_ADMIN", "SCHOOL_ADMIN"],
    icon: ShieldCheck,
  },
  {
    id: "qa-backup-export",
    label: "Backup & Data Export",
    subtitle: "Download full-year Excel/ZIP school archive",
    tab: "security",
    href: "/dashboard/security?tab=backups",
    roles: ["SUPER_ADMIN", "SCHOOL_ADMIN"],
    icon: Archive,
  },
  {
    id: "qa-settings",
    label: "Institute Branding & Settings",
    subtitle: "Customize school logo, name, colors & contact",
    tab: "settings",
    roles: ["SUPER_ADMIN", "SCHOOL_ADMIN"],
    icon: Settings,
  },
  {
    id: "qa-results",
    label: "Download Result Sheets",
    subtitle: "View or export published academic result sheets",
    tab: "results",
    roles: ["STUDENT", "PARENT", "TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"],
    icon: FileSpreadsheet,
  },
  {
    id: "qa-profile",
    label: "Open My Profile",
    subtitle: "Manage account details, documents & password",
    tab: "profile",
    roles: [
      "SUPER_ADMIN",
      "SCHOOL_ADMIN",
      "TEACHER",
      "STUDENT",
      "PARENT",
      "ACCOUNTANT",
      "LIBRARIAN",
    ],
    icon: UserCircle,
  },
];

function getNavigationItemsForRole(role: string): NavDef[] {
  const isStudentOrParent = role === "STUDENT" || role === "PARENT";
  const isTeacher = role === "TEACHER";

  const allRoutes: NavDef[] = [
    {
      tab: "overview",
      label: "Dashboard Overview",
      keywords: ["home", "overview", "stats", "kpi"],
      icon: LayoutDashboard,
    },
    {
      tab: "students",
      label: "Students & Admissions",
      keywords: ["admission", "enroll", "pupils", "roster"],
      icon: GraduationCap,
    },
    {
      tab: "staff",
      label: "Staff & Faculty",
      keywords: ["teachers", "employees", "hr", "directory"],
      icon: Users,
    },
    {
      tab: "attendance",
      label: isStudentOrParent
        ? "My Attendance"
        : isTeacher
        ? "Student Attendance"
        : "Attendance Management",
      keywords: ["present", "absent", "roll call"],
      icon: CalendarCheck,
    },
    {
      tab: "payroll",
      label: isTeacher ? "My Payslips" : "HR & Staff Payroll",
      keywords: ["salary", "payslip", "disbursement"],
      icon: Coins,
    },
    {
      tab: "leaves",
      label: isTeacher ? "Leave Status" : "Leave Approvals",
      keywords: ["vacation", "sick leave", "time off"],
      icon: CalendarDays,
    },
    {
      tab: "academics",
      label: "Classes & Routine",
      keywords: ["timetable", "schedule", "sections"],
      icon: BookOpen,
    },
    {
      tab: "subjects",
      label: "Classes & Subjects",
      keywords: ["curriculum", "courses", "syllabus"],
      icon: Layers,
    },
    {
      tab: "routine",
      label: isTeacher ? "Class Timetable" : "Class Routine",
      keywords: ["periods", "timetable", "schedule"],
      icon: BookOpen,
    },
    {
      tab: "homework",
      label: "Homework",
      keywords: ["assignments", "tasks", "submissions"],
      icon: GraduationCap,
    },
    {
      tab: "lessons",
      label: "Lesson Planning",
      keywords: ["ai", "question paper", "curriculum"],
      icon: BookOpen,
    },
    {
      tab: "question-builder",
      label: "Question Paper Builder",
      keywords: ["exam", "wysiwyg", "mcq", "cq", "print", "studio"],
      icon: FileSpreadsheet,
    },
    {
      tab: "question-papers",
      label: "Finalized Question Papers",
      keywords: ["saved papers", "question list", "finalized", "archive", "exam"],
      icon: FileSpreadsheet,
    },
    {
      tab: "exams",
      label: isStudentOrParent ? "Exam Marksheet" : "Exams & Marksheet",
      keywords: ["marks", "grades", "assessment"],
      icon: Award,
    },
    {
      tab: "exam-routine",
      label: "Exam Routine",
      keywords: ["exam schedule", "datesheet", "hall"],
      icon: CalendarClock,
    },
    {
      tab: "results",
      label: isStudentOrParent ? "My Result Sheets" : "Result Sheets",
      keywords: ["gpa", "report card", "transcript"],
      icon: FileSpreadsheet,
    },
    {
      tab: "fees",
      label: isStudentOrParent ? "My Class Fees" : "Class Fees",
      keywords: ["tuition", "dues", "fee structure"],
      icon: Wallet,
    },
    {
      tab: "finance",
      label: isStudentOrParent ? "Fee Statements" : "Fees & Invoices",
      keywords: ["billing", "receipts", "payments", "invoices"],
      icon: Receipt,
    },
    {
      tab: "expenses",
      label: isTeacher ? "Expense Claims & Budget" : "Expense Tracker",
      keywords: ["vouchers", "petty cash", "accounts"],
      icon: Coins,
    },
    {
      tab: "library",
      label: isStudentOrParent ? "Library Catalog" : "Library & Transport",
      keywords: ["books", "bus", "routes", "vehicles"],
      icon: Library,
    },
    {
      tab: "notices",
      label: "Notice Board",
      keywords: ["announcements", "circulars", "alerts"],
      icon: Bell,
    },
    {
      tab: "blogs",
      label: "Campus Blogs",
      keywords: ["articles", "news", "stories"],
      icon: Newspaper,
    },
    {
      tab: "messages",
      label: isTeacher
        ? "Parent Consultation"
        : isStudentOrParent
        ? "Teacher Chat"
        : "Consultation & Chat",
      keywords: ["inbox", "chat", "messages"],
      icon: MessageSquare,
    },
    {
      tab: "profile",
      label: isStudentOrParent ? "My Information" : "My Profile",
      keywords: ["account", "password", "documents"],
      icon: UserCircle,
    },
    {
      tab: "settings",
      label: "Institute Settings",
      keywords: ["branding", "logo", "colors", "domain"],
      icon: Settings,
    },
    {
      tab: "security",
      label: "Access & Security",
      keywords: ["audit logs", "activity trail", "rbac", "backup", "export", "zip"],
      icon: ShieldCheck,
    },
  ];

  return allRoutes.filter((item) => isRoleAuthorizedForTab(role, item.tab));
}

const MAX_RECENT_ITEMS = 5;

function readStoredRecentVisits(storageKey: string): RecentVisitItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_RECENT_ITEMS) : [];
  } catch {
    return [];
  }
}

export function GlobalCommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useTransitionRouter();
  const { activeRole, activeTenantId, user } = useAppSelector((state) => state.auth);

  const recentStorageKey = useMemo(
    () => `sms_cmd_recent_${user?.id || "anon"}_${activeTenantId || "default"}`,
    [user?.id, activeTenantId]
  );

  const [query, setQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState<SearchResponsePayload>(EMPTY_SEARCH_DATA);
  const [recentVisits, setRecentVisits] = useState<RecentVisitItem[]>(() =>
    readStoredRecentVisits(recentStorageKey)
  );

  const abortRef = useRef<AbortController | null>(null);

  const handleDialogOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (nextOpen) {
        setRecentVisits(readStoredRecentVisits(recentStorageKey));
      } else {
        abortRef.current?.abort();
        setQuery("");
        setResults(EMPTY_SEARCH_DATA);
        setIsSearching(false);
      }
      onOpenChange(nextOpen);
    },
    [onOpenChange, recentStorageKey]
  );

  const handleQueryChange = useCallback((nextQuery: string) => {
    setQuery(nextQuery);
    if (nextQuery.trim().length < 2) {
      abortRef.current?.abort();
      setResults(EMPTY_SEARCH_DATA);
      setIsSearching(false);
    } else {
      setIsSearching(true);
    }
  }, []);

  // Global Cmd+K / Ctrl+K shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        handleDialogOpenChange(!open);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, handleDialogOpenChange]);

  // Abort any in-flight request on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // 250ms debounced search with AbortController cancellation
  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) return;

    const timerId = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const headers: HeadersInit = {};
        if (activeTenantId) headers["x-tenant-id"] = activeTenantId;
        if (activeRole) headers["x-user-role"] = activeRole;
        if (user?.id) headers["x-user-id"] = user.id;
        if (user?.email) headers["x-user-email"] = user.email;

        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          method: "GET",
          headers,
          signal: controller.signal,
        });

        if (!res.ok) {
          if (!controller.signal.aborted) {
            setResults(EMPTY_SEARCH_DATA);
            setIsSearching(false);
          }
          return;
        }

        const payload = await res.json();
        if (!controller.signal.aborted) {
          setResults(payload?.data || EMPTY_SEARCH_DATA);
          setIsSearching(false);
        }
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
        setResults(EMPTY_SEARCH_DATA);
        setIsSearching(false);
      }
    }, 250);

    return () => {
      clearTimeout(timerId);
    };
  }, [query, open, activeTenantId, activeRole, user?.id, user?.email]);

  const roleQuickActions = useMemo(
    () => QUICK_ACTIONS.filter((action) => action.roles.includes(activeRole)),
    [activeRole]
  );

  const roleNavigationItems = useMemo(
    () => getNavigationItemsForRole(activeRole),
    [activeRole]
  );

  const permittedRecentVisits = useMemo(
    () =>
      recentVisits.filter((item) =>
        item.tab ? isRoleAuthorizedForTab(activeRole, item.tab) : true
      ),
    [recentVisits, activeRole]
  );

  const persistRecentVisit = useCallback(
    (entry: RecentVisitItem) => {
      setRecentVisits((prev) => {
        const next = [entry, ...prev.filter((item) => item.id !== entry.id)].slice(
          0,
          MAX_RECENT_ITEMS
        );
        try {
          window.localStorage.setItem(recentStorageKey, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
    },
    [recentStorageKey]
  );

  const handleSelectNavigation = useCallback(
    (entry: RecentVisitItem) => {
      persistRecentVisit(entry);
      handleDialogOpenChange(false);
      router.push(entry.href);
    },
    [persistRecentVisit, handleDialogOpenChange, router]
  );

  const handleClearRecent = useCallback(() => {
    setRecentVisits([]);
    try {
      window.localStorage.removeItem(recentStorageKey);
    } catch {
      // ignore
    }
  }, [recentStorageKey]);

  const hasLiveQuery = query.trim().length >= 2;
  const totalLiveHits =
    results.students.length +
    results.staff.length +
    results.invoices.length +
    results.classes.length +
    results.exams.length;

  const renderLiveGroup = (
    heading: string,
    items: SearchResultItem[],
    Icon: LucideIcon,
    tabHint: PortalTab
  ) => {
    if (items.length === 0) return null;
    return (
      <CommandGroup heading={heading}>
        {items.map((item) => (
          <CommandItem
            key={`${item.category}-${item.id}`}
            value={`${item.category}-${item.id}-${item.title}`}
            keywords={[item.title, item.subtitle, item.badge, query]}
            onSelect={() =>
              handleSelectNavigation({
                id: `${item.category}-${item.id}`,
                title: item.title,
                subtitle: item.subtitle,
                href: item.href,
                badge: item.badge,
                tab: tabHint,
              })
            }
          >
            <div className="h-7 w-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Icon className="h-3.5 w-3.5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-foreground truncate">{item.title}</p>
              <p className="text-[11px] text-muted-foreground truncate">{item.subtitle}</p>
            </div>
            {item.badge && (
              <Badge
                variant="outline"
                className="text-[10px] font-medium shrink-0 border-border/80 bg-muted/40"
              >
                {item.badge}
              </Badge>
            )}
          </CommandItem>
        ))}
      </CommandGroup>
    );
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={handleDialogOpenChange}
      title="Global Command Palette"
      description="Quickly jump to routes, actions, students, staff, classes, exams, or invoices."
    >
      <CommandInput
        value={query}
        onValueChange={handleQueryChange}
        placeholder="Search students, staff, classes, invoices, or type a command..."
        rightSlot={
          <div className="flex items-center gap-2 shrink-0">
            {isSearching && (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" aria-label="Searching" />
            )}
            <kbd className="hidden sm:inline-flex items-center rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
              ESC
            </kbd>
          </div>
        }
      />

      <CommandList>
        <CommandEmpty>
          {isSearching ? (
            <div className="flex items-center justify-center gap-2 py-2 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              <span>Searching campus records...</span>
            </div>
          ) : (
            <div className="space-y-1">
              <p className="font-medium text-foreground">
                No matching records or commands found.
              </p>
              <p className="text-[11px] text-muted-foreground">
                Try searching by name, roll number, admission ID, employee ID, or class name.
              </p>
            </div>
          )}
        </CommandEmpty>

        {/* Live Database Results (scoped by tenantId & role) */}
        {hasLiveQuery && (
          <>
            {renderLiveGroup("Students", results.students, GraduationCap, "students")}
            {renderLiveGroup("Teachers & Staff", results.staff, Users, "staff")}
            {renderLiveGroup("Invoices & Fees", results.invoices, Receipt, "finance")}
            {renderLiveGroup("Classes", results.classes, Layers, "subjects")}
            {renderLiveGroup("Examinations", results.exams, Award, "exams")}
            {totalLiveHits > 0 && <CommandSeparator />}
          </>
        )}

        {/* Recent Searches / Visits (persisted per user + tenant) */}
        {!hasLiveQuery && permittedRecentVisits.length > 0 && (
          <>
            <CommandGroup
              heading={
                <span className="flex items-center justify-between w-full">
                  <span className="inline-flex items-center gap-1.5">
                    <History className="h-3 w-3" />
                    Recent Visits
                  </span>
                  <button
                    type="button"
                    onClick={handleClearRecent}
                    className="text-[10px] font-medium normal-case tracking-normal text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    Clear
                  </button>
                </span>
              }
            >
              {permittedRecentVisits.map((recent) => (
                <CommandItem
                  key={`recent-${recent.id}`}
                  value={`recent-${recent.id}-${recent.title}`}
                  keywords={[recent.title, recent.subtitle, recent.badge || ""]}
                  onSelect={() => handleSelectNavigation(recent)}
                >
                  <div className="h-7 w-7 rounded-lg bg-muted text-muted-foreground flex items-center justify-center shrink-0">
                    <Clock className="h-3.5 w-3.5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-foreground truncate">{recent.title}</p>
                    <p className="text-[11px] text-muted-foreground truncate">{recent.subtitle}</p>
                  </div>
                  {recent.badge && (
                    <Badge variant="outline" className="text-[10px] shrink-0">
                      {recent.badge}
                    </Badge>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
          </>
        )}

        {/* Quick Actions (filtered by role) */}
        {roleQuickActions.length > 0 && (
          <>
            <CommandGroup heading="Quick Actions">
              {roleQuickActions.map((action) => {
                const Icon = action.icon;
                const href = action.href || getRouteForTab(action.tab);
                return (
                  <CommandItem
                    key={action.id}
                    value={`${action.label} ${action.subtitle}`}
                    keywords={[action.label, action.subtitle, "action"]}
                    onSelect={() =>
                      handleSelectNavigation({
                        id: action.id,
                        title: action.label,
                        subtitle: action.subtitle,
                        href,
                        badge: "Action",
                        tab: action.tab,
                      })
                    }
                  >
                    <div className="h-7 w-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-foreground truncate">
                        {action.label}
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {action.subtitle}
                      </p>
                    </div>
                    <CommandShortcut className="inline-flex items-center gap-1">
                      <PlusCircle className="h-3 w-3 text-primary/70" />
                    </CommandShortcut>
                  </CommandItem>
                );
              })}
            </CommandGroup>
            <CommandSeparator />
          </>
        )}

        {/* Navigation Routes (filtered by role) */}
        <CommandGroup heading="Navigation">
          {roleNavigationItems.map((nav) => {
            const Icon = nav.icon;
            const href = getRouteForTab(nav.tab);
            return (
              <CommandItem
                key={`nav-${nav.tab}`}
                value={`nav-${nav.tab}-${nav.label}`}
                keywords={[nav.label, ...nav.keywords, href]}
                onSelect={() =>
                  handleSelectNavigation({
                    id: `nav-${nav.tab}`,
                    title: nav.label,
                    subtitle: href,
                    href,
                    badge: "Page",
                    tab: nav.tab,
                  })
                }
              >
                <div className="h-7 w-7 rounded-lg bg-muted/80 text-muted-foreground flex items-center justify-center shrink-0">
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-foreground truncate">{nav.label}</p>
                </div>
                <CommandShortcut className="hidden sm:inline-flex items-center gap-1 text-muted-foreground/80">
                  <Compass className="h-3 w-3" />
                  <span>{href}</span>
                </CommandShortcut>
              </CommandItem>
            );
          })}
        </CommandGroup>
      </CommandList>

      {/* Keyboard Navigation Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/80 bg-muted/30 px-3.5 py-2 text-[11px] text-muted-foreground">
        <div className="hidden sm:flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <kbd className="rounded border border-border bg-card px-1.5 py-0.5 text-[10px] font-semibold">
              ↑↓
            </kbd>
            <span>Navigate</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <kbd className="rounded border border-border bg-card px-1.5 py-0.5 text-[10px] font-semibold inline-flex items-center">
              <CornerDownLeft className="h-2.5 w-2.5" />
            </kbd>
            <span>Select</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <kbd className="rounded border border-border bg-card px-1.5 py-0.5 text-[10px] font-semibold">
              Esc
            </kbd>
            <span>Close</span>
          </span>
        </div>
        <span className="text-[10px] font-medium text-muted-foreground ml-auto sm:ml-0">
          {hasLiveQuery
            ? isSearching
              ? "Searching..."
              : `${totalLiveHits} database match${totalLiveHits === 1 ? "" : "es"}`
            : "Type 2+ chars for live search"}
        </span>
      </div>
    </CommandDialog>
  );
}
