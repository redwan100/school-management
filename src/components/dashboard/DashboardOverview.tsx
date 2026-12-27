"use client";

import { useTransitionRouter as useRouter } from "@/components/providers/PageTransitionProvider";
import { useAppSelector } from "@/redux/hooks";
import SuperAdminView from "./SuperAdminView";
import SchoolAdminView from "./SchoolAdminView";
import TeacherView from "./TeacherView";
import StudentParentView from "./StudentParentView";
import { getRouteForTab } from "@/lib/portal-routes";

export default function DashboardOverview() {
  const router = useRouter();
  const { activeRole } = useAppSelector((state) => state.auth);

  const handleNavigate = (tab: string) => {
    router.push(getRouteForTab(tab));
  };

  switch (activeRole) {
    case "SUPER_ADMIN":
      return <SuperAdminView onNavigate={handleNavigate} />;
    case "TEACHER":
      return <TeacherView onNavigate={handleNavigate} />;
    case "STUDENT":
    case "PARENT":
      return <StudentParentView onNavigate={handleNavigate} />;
    case "SCHOOL_ADMIN":
    case "ACCOUNTANT":
    case "LIBRARIAN":
    default:
      return <SchoolAdminView onNavigate={handleNavigate} />;
  }
}
