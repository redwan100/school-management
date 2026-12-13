"use client";

import { useState } from "react";
import Link from "next/link";
import { useAppSelector } from "@/redux/hooks";
import { useGetPublicOverviewQuery } from "@/redux/api/baseApi";
import { ThemeSwitcher } from "@/components/common/ThemeSwitcher";
import { BlogArticleReader, estimateReadingTime, stripBlogPreviewText } from "@/components/blogs/BlogContentRenderer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { FormDialog } from "@/components/common/FormDialog";
import {
  GraduationCap,
  ShieldCheck,
  Briefcase,
  BookOpen,
  Bell,
  ArrowRight,
  Calendar,
  MapPin,
  Phone,
  Mail,
  CheckCircle2,
  Pin,
  FileText,
  ExternalLink,
  LogIn,
  LayoutDashboard,
  Sparkles,
  Users,
  Library,
  FlaskConical,
  Bus,
  Monitor,
  Trophy,
  Clock,
  Quote,
  Eye,
  Award,
  Layers,
  Newspaper,
} from "lucide-react";

const FACILITIES = [
  {
    title: "Smart Digital Classrooms",
    desc: "Interactive multimedia boards, climate-controlled rooms, and high-speed campus fiber connectivity.",
    icon: Monitor,
    tag: "Tech-Enabled",
  },
  {
    title: "Modern Science & STEM Labs",
    desc: "Dedicated Physics, Chemistry, Biology, and Robotics laboratories meeting international safety standards.",
    icon: FlaskConical,
    tag: "Hands-On",
  },
  {
    title: "Central Academic Library",
    desc: "Thousands of curated reference volumes, academic journals, and quiet digital reading zones.",
    icon: Library,
    tag: "Knowledge Hub",
  },
  {
    title: "Safe Campus Transport",
    desc: "Dedicated fleet covering major city routes with scheduled pick-up & drop-off monitoring.",
    icon: Bus,
    tag: "Citywide Routes",
  },
  {
    title: "Sports & Co-Curriculars",
    desc: "Debate society, coding club, athletics field, and annual inter-school science olympiads.",
    icon: Trophy,
    tag: "Holistic Growth",
  },
  {
    title: "Unified Parent-Teacher Portal",
    desc: "Real-time attendance tracking, term marksheets, fee statements, and direct faculty consultation.",
    icon: Users,
    tag: "Connected Campus",
  },
];

export default function PublicSchoolLanding() {
  const { isAuthenticated, hydrated, user, activeTenantName } = useAppSelector((state) => state.auth);
  const { data: overviewRes, isLoading } = useGetPublicOverviewQuery();

  const [previewNotice, setPreviewNotice] = useState<{
    title: string;
    url: string;
    isPdf: boolean;
  } | null>(null);
  const [readingPublicBlog, setReadingPublicBlog] = useState<any | null>(null);

  const overview = overviewRes?.data;
  const institution = overview?.institution;
  const stats = overview?.stats || { students: 0, faculty: 0, classes: 0, libraryBooks: 0 };
  const classes = overview?.classes || [];
  const faculty = overview?.faculty || [];
  const publicNotices = overview?.notices || [];
  const publicBlogs = overview?.blogs || [];

  const schoolName = institution?.name || activeTenantName || "Ideal International School";

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground font-sans selection:bg-primary/20 selection:text-primary">
      {/* 1. Sticky Glassmorphic Public Header */}
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/80 backdrop-blur-lg">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="h-9 w-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-bold shadow-xs group-hover:scale-105 transition-transform">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <span className="font-bold text-sm tracking-tight text-foreground block leading-tight">
                {schoolName}
              </span>
              <span className="text-[10px] text-muted-foreground font-medium">
                Est. 1998 &bull; Excellence in Education
              </span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-6 text-xs font-medium text-muted-foreground">
            <a href="#about" className="hover:text-foreground transition-colors">
              About
            </a>
            <a href="#programs" className="hover:text-foreground transition-colors">
              Programs
            </a>
            <a href="#faculty" className="hover:text-foreground transition-colors">
              Faculty
            </a>
            <a href="#facilities" className="hover:text-foreground transition-colors">
              Facilities
            </a>
            <a href="#notices" className="hover:text-foreground transition-colors">
              Notices
            </a>
            <a href="#blogs" className="hover:text-foreground transition-colors">
              Blogs
            </a>
            <a href="#contact" className="hover:text-foreground transition-colors">
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <ThemeSwitcher />
            {hydrated && isAuthenticated && user ? (
              <Link href="/dashboard">
                <Button size="sm" className="h-9 rounded-lg px-4 text-xs font-semibold gap-1.5 cursor-pointer shadow-xs">
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  Dashboard
                </Button>
              </Link>
            ) : (
              <Link href="/login">
                <Button size="sm" className="h-9 rounded-lg px-4 text-xs font-semibold gap-1.5 cursor-pointer shadow-xs">
                  <LogIn className="h-3.5 w-3.5" />
                  Portal Login
                </Button>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* 2. Modern Editorial Split Hero */}
        <section className="relative overflow-hidden border-b border-border bg-gradient-to-b from-primary/5 via-background to-background">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left Copy & Metrics */}
              <div className="lg:col-span-6 space-y-6">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-semibold">
                  <Sparkles className="h-3.5 w-3.5" />
                  Admissions Open &mdash; Academic Session 2026
                </div>

                <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-foreground leading-[1.12]">
                  Shaping Curious Minds at{" "}
                  <span className="text-primary">{schoolName}</span>
                </h1>

                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-xl">
                  A premier single-campus academic institution nurturing intellectual curiosity, ethical leadership, and digital literacy from Primary through Higher Secondary levels.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {hydrated && isAuthenticated ? (
                    <Link href="/dashboard">
                      <Button size="lg" className="h-11 px-6 rounded-xl text-xs font-semibold gap-2 cursor-pointer shadow-sm">
                        <LayoutDashboard className="h-4 w-4" />
                        Open My Dashboard
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </Link>
                  ) : (
                    <Link href="/login">
                      <Button size="lg" className="h-11 px-6 rounded-xl text-xs font-semibold gap-2 cursor-pointer shadow-sm">
                        <LogIn className="h-4 w-4" />
                        Sign In to Campus Portal
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </Link>
                  )}
                  <a href="#notices">
                    <Button variant="outline" size="lg" className="h-11 px-5 rounded-xl text-xs font-semibold gap-2 cursor-pointer">
                      <Bell className="h-4 w-4 text-primary" />
                      Latest Circulars
                    </Button>
                  </a>
                </div>

                {/* Live PostgreSQL Stats Row */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-border/70">
                  <div>
                    <p className="text-xl sm:text-2xl font-extrabold text-foreground">
                      {isLoading ? "—" : `${stats.students}+`}
                    </p>
                    <p className="text-[11px] text-muted-foreground font-medium">Enrolled Learners</p>
                  </div>
                  <div>
                    <p className="text-xl sm:text-2xl font-extrabold text-foreground">
                      {isLoading ? "—" : `${stats.faculty}+`}
                    </p>
                    <p className="text-[11px] text-muted-foreground font-medium">Expert Faculty</p>
                  </div>
                  <div>
                    <p className="text-xl sm:text-2xl font-extrabold text-foreground">
                      {isLoading ? "—" : stats.classes}
                    </p>
                    <p className="text-[11px] text-muted-foreground font-medium">Academic Grades</p>
                  </div>
                  <div>
                    <p className="text-xl sm:text-2xl font-extrabold text-foreground">
                      {isLoading ? "—" : `${stats.libraryBooks}+`}
                    </p>
                    <p className="text-[11px] text-muted-foreground font-medium">Library Books</p>
                  </div>
                </div>
              </div>

              {/* Right Visual Campus Frame */}
              <div className="lg:col-span-6">
                <div className="relative rounded-2xl border border-border bg-card p-2 shadow-xl">
                  <div className="relative overflow-hidden rounded-xl aspect-[16/10] bg-muted">
                    <img
                      src="/images/campus-hero.jpg"
                      alt={`${schoolName} Modern Campus`}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                    <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3 text-white">
                      <div>
                        <p className="text-[11px] uppercase tracking-wider text-white/80">
                          Main Academic Campus
                        </p>
                        <p className="text-sm font-bold">
                          {institution?.address || "Motijheel, Dhaka-1000, Bangladesh"}
                        </p>
                      </div>
                      <Badge className="bg-emerald-500/90 text-white border-none text-[10px] font-semibold shrink-0">
                        98.4% Pass Rate
                      </Badge>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. About & Leadership Vision */}
        <section id="about" className="py-14 sm:py-16 px-4 sm:px-6 max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <Card className="lg:col-span-7 rounded-2xl border border-border bg-card shadow-xs flex flex-col justify-between">
              <CardHeader className="pb-3">
                <Badge variant="outline" className="w-fit text-[10px] text-primary border-primary/25 mb-2">
                  About Our Institution
                </Badge>
                <CardTitle className="text-2xl font-bold tracking-tight">
                  Tradition of Academic Distinction Since 1998
                </CardTitle>
                <CardDescription className="text-xs leading-relaxed pt-1">
                  {schoolName} combines rigorous national and international curriculum frameworks with personalized mentorship, ensuring every learner develops strong analytical skills, integrity, and global readiness.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div className="p-3.5 rounded-xl border border-border bg-muted/30 space-y-1">
                  <Award className="h-4 w-4 text-primary" />
                  <p className="text-xs font-bold text-foreground">Academic Rigor</p>
                  <p className="text-[11px] text-muted-foreground">
                    Structured evaluation &amp; continuous feedback loops.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl border border-border bg-muted/30 space-y-1">
                  <Users className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <p className="text-xs font-bold text-foreground">1:18 Mentorship</p>
                  <p className="text-[11px] text-muted-foreground">
                    Dedicated faculty advisors guiding every section.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl border border-border bg-muted/30 space-y-1">
                  <Monitor className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  <p className="text-xs font-bold text-foreground">Digital Campus</p>
                  <p className="text-[11px] text-muted-foreground">
                    Real-time academic &amp; attendance transparency.
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5 rounded-2xl border border-primary/20 bg-primary/5 shadow-xs flex flex-col justify-between">
              <CardHeader className="pb-2">
                <Quote className="h-7 w-7 text-primary/40" />
                <CardTitle className="text-base font-bold pt-2">
                  Principal&apos;s Welcome Message
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed italic">
                  &ldquo;Education is not merely the memorization of facts, but the cultivation of character, curiosity, and resilience. Through our digital portal, parents, teachers, and students collaborate seamlessly every single day.&rdquo;
                </p>
                <div className="flex items-center gap-3 pt-2 border-t border-primary/15">
                  <Avatar className="h-10 w-10 border border-primary/20">
                    <AvatarFallback className="bg-primary text-primary-foreground text-xs font-bold">
                      FC
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="text-xs font-bold text-foreground">Dr. Farhan Chowdhury</p>
                    <p className="text-[11px] text-muted-foreground">Principal &amp; Head of Institution</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* 4. Academic Programs & Live Classes */}
        <section id="programs" className="py-12 px-4 sm:px-6 border-y border-border bg-muted/20">
          <div className="max-w-6xl mx-auto space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <Badge variant="outline" className="text-[10px] text-primary border-primary/25">
                  Academic Structure
                </Badge>
                <h2 className="text-2xl font-bold tracking-tight text-foreground">
                  Active Classes &amp; Curriculum Wings
                </h2>
                <p className="text-xs text-muted-foreground max-w-xl">
                  Live academic levels currently active at {schoolName}, structured with dedicated subject teachers and balanced section capacities.
                </p>
              </div>
              <Link href="/login">
                <Button variant="outline" size="sm" className="h-9 text-xs gap-1.5 cursor-pointer">
                  Student &amp; Routine Portal
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {classes.length > 0 ? (
                classes.map((cls: any) => (
                  <Card key={cls.id} className="rounded-xl border border-border bg-card shadow-xs hover:border-primary/40 transition-colors">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <div className="p-2 rounded-lg bg-primary/10 text-primary">
                          <Layers className="h-4 w-4" />
                        </div>
                        <Badge variant="outline" className="text-[10px]">
                          {cls._count?.sections || 1} Sections
                        </Badge>
                      </div>
                      <CardTitle className="text-base font-bold pt-2">{cls.name}</CardTitle>
                      <CardDescription className="text-xs">
                        Full curriculum wing with continuous assessment &amp; timetable slots.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="pt-2 flex items-center justify-between text-xs text-muted-foreground border-t border-border/60">
                      <span>{cls._count?.subjects || 0} Core Subjects</span>
                      <span className="font-semibold text-foreground">
                        {cls._count?.students || 0} Students
                      </span>
                    </CardContent>
                  </Card>
                ))
              ) : (
                [
                  { name: "Primary Wing (Class 1–5)", desc: "Foundational literacy, numeracy, arts, and interactive learning." },
                  { name: "Junior Secondary (Class 6–8)", desc: "Core sciences, mathematics, languages, and ICT fundamentals." },
                  { name: "Secondary Wing (Class 9–10)", desc: "Specialized Science, Business Studies, and Humanities streams." },
                ].map((prog) => (
                  <Card key={prog.name} className="rounded-xl border border-border bg-card shadow-xs">
                    <CardHeader className="pb-2">
                      <div className="p-2 rounded-lg bg-primary/10 text-primary w-fit">
                        <BookOpen className="h-4 w-4" />
                      </div>
                      <CardTitle className="text-base font-bold pt-2">{prog.name}</CardTitle>
                      <CardDescription className="text-xs">{prog.desc}</CardDescription>
                    </CardHeader>
                  </Card>
                ))
              )}
            </div>
          </div>
        </section>

        {/* 5. Distinguished Faculty Spotlight */}
        {faculty.length > 0 && (
          <section id="faculty" className="py-14 px-4 sm:px-6 max-w-6xl mx-auto space-y-8">
            <div className="text-center space-y-2 max-w-xl mx-auto">
              <Badge variant="outline" className="text-[10px] text-primary border-primary/25">
                Academic Mentors
              </Badge>
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                Distinguished Faculty Members
              </h2>
              <p className="text-xs text-muted-foreground">
                Experienced educators dedicated to fostering deep subject mastery and student success.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {faculty.map((f: any) => {
                const teacherName = f.user?.name || "Faculty Member";
                const initials = teacherName
                  .split(" ")
                  .map((p: string) => p[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase();
                return (
                  <Card key={f.id} className="rounded-xl border border-border bg-card shadow-xs hover:border-primary/30 transition-colors">
                    <CardContent className="p-5 flex items-start gap-3.5">
                      <Avatar className="h-11 w-11 border border-primary/20 shrink-0">
                        <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                          {initials}
                        </AvatarFallback>
                      </Avatar>
                      <div className="space-y-1 min-w-0">
                        <p className="text-sm font-bold text-foreground truncate">{teacherName}</p>
                        <p className="text-xs font-medium text-primary truncate">{f.designation}</p>
                        {f.qualification && (
                          <p className="text-[11px] text-muted-foreground truncate">{f.qualification}</p>
                        )}
                        {f.department?.name && (
                          <Badge variant="outline" className="text-[9px] mt-1">
                            {f.department.name}
                          </Badge>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </section>
        )}

        {/* 6. Campus Facilities Bento Grid */}
        <section id="facilities" className="py-12 px-4 sm:px-6 border-t border-border bg-muted/20">
          <div className="max-w-6xl mx-auto space-y-8">
            <div className="text-center space-y-2 max-w-xl mx-auto">
              <Badge variant="outline" className="text-[10px] text-primary border-primary/25">
                Campus Infrastructure
              </Badge>
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                Built for Inspired Learning
              </h2>
              <p className="text-xs text-muted-foreground">
                Comprehensive academic, scientific, athletic, and digital infrastructure under one roof.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {FACILITIES.map((item) => {
                const Icon = item.icon;
                return (
                  <Card key={item.title} className="rounded-xl border border-border bg-card shadow-xs">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <div className="p-2 rounded-lg bg-primary/10 text-primary">
                          <Icon className="h-4 w-4" />
                        </div>
                        <Badge variant="outline" className="text-[10px]">
                          {item.tag}
                        </Badge>
                      </div>
                      <CardTitle className="text-sm font-bold pt-2">{item.title}</CardTitle>
                    </CardHeader>
                    <CardContent className="text-xs text-muted-foreground leading-relaxed">
                      {item.desc}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* 7. Live Public Notice Board (with Inline Document Preview) */}
        <section id="notices" className="py-14 px-4 sm:px-6 max-w-6xl mx-auto space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-primary">
                <Bell className="h-4 w-4" />
                Live Institutional Circulars
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                Public Notice Board
              </h2>
              <p className="text-xs text-muted-foreground">
                Official announcements, exam schedules, and campus circulars open to everyone.
              </p>
            </div>
            <Link href="/login">
              <Button variant="outline" size="sm" className="h-9 text-xs gap-1.5 cursor-pointer">
                Portal Login for Full Archive
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2].map((i) => (
                <Card key={i} className="rounded-xl border border-border bg-card p-6 animate-pulse h-36" />
              ))}
            </div>
          ) : publicNotices.length === 0 ? (
            <Card className="rounded-xl border border-border bg-card p-8 text-center text-xs text-muted-foreground">
              No public circulars published yet.
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {publicNotices.map((notice: any) => {
                const isPdf = notice.attachmentUrl?.toLowerCase().endsWith(".pdf");
                return (
                  <Card
                    key={notice.id}
                    className={`rounded-xl border bg-card shadow-xs flex flex-col justify-between ${
                      notice.isPinned ? "border-primary/35" : "border-border"
                    }`}
                  >
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                          <Calendar className="h-3 w-3" />
                          {new Date(notice.createdAt).toLocaleDateString()}
                        </div>
                        {notice.isPinned && (
                          <Badge className="text-[10px] gap-1 bg-primary/10 text-primary border border-primary/20">
                            <Pin className="h-2.5 w-2.5" />
                            Pinned
                          </Badge>
                        )}
                      </div>
                      <CardTitle className="text-sm font-bold text-foreground pt-1">
                        {notice.title}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 text-xs text-muted-foreground">
                      <p className="line-clamp-3 leading-relaxed">{notice.content}</p>
                      {notice.attachmentUrl && (
                        <div className="flex items-center gap-2 pt-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setPreviewNotice({
                                title: notice.title,
                                url: notice.attachmentUrl,
                                isPdf: Boolean(isPdf),
                              })
                            }
                            className="h-7 px-2.5 text-[11px] gap-1.5 border-primary/30 text-primary hover:bg-primary/10 cursor-pointer"
                          >
                            <Eye className="h-3 w-3" />
                            Preview {isPdf ? "PDF" : "Image"}
                          </Button>
                          <a
                            href={notice.attachmentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                          >
                            <ExternalLink className="h-3 w-3" />
                            Open
                          </a>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </section>

        {/* 7.5 Public Campus Blogs & Stories */}
        <section id="blogs" className="py-12 px-4 sm:px-6 border-t border-border bg-muted/15">
          <div className="max-w-6xl mx-auto space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-primary">
                  <Newspaper className="h-4 w-4" />
                  Published Campus Stories
                </div>
                <h2 className="text-2xl font-bold tracking-tight text-foreground">
                  Campus Blog &amp; Editorial Voices
                </h2>
                <p className="text-xs text-muted-foreground">
                  Featured articles written by faculty, administrators, and admin-approved student contributors.
                </p>
              </div>
              <Link href="/login">
                <Button variant="outline" size="sm" className="h-9 text-xs gap-1.5 cursor-pointer">
                  Write in Portal Studio
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>

            {isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[1, 2, 3].map((i) => (
                  <Card key={i} className="rounded-xl border border-border bg-card p-6 animate-pulse h-56" />
                ))}
              </div>
            ) : publicBlogs.length === 0 ? (
              <Card className="rounded-xl border border-border bg-card p-8 text-center text-xs text-muted-foreground">
                No published campus blogs yet. Sign in as Admin, Teacher, or Student to compose &amp; publish stories!
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {publicBlogs.map((blog: any) => {
                  const preview = blog.excerpt || stripBlogPreviewText(blog.content, 120);
                  const readMins = estimateReadingTime(blog.content);
                  return (
                    <Card
                      key={blog.id}
                      onClick={() => setReadingPublicBlog(blog)}
                      className="rounded-2xl border border-border/80 bg-card shadow-sm hover:shadow-md hover:-translate-y-0.5 hover:border-primary/40 transition-all duration-200 overflow-hidden cursor-pointer flex flex-col justify-between p-0 gap-0 group"
                    >
                      <div className="flex flex-col flex-1">
                        <div className="relative h-44 w-full bg-gradient-to-br from-primary/14 via-accent/40 to-chart-5/12 overflow-hidden border-b border-border/60 shrink-0">
                          {blog.coverImageUrl ? (
                            <>
                              <img
                                src={blog.coverImageUrl}
                                alt={blog.title}
                                className="w-full h-full object-cover block group-hover:scale-105 transition-transform duration-300"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-black/5 to-transparent pointer-events-none" />
                            </>
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center gap-2">
                              <div className="h-11 w-11 rounded-2xl bg-card/90 border border-primary/20 shadow-xs flex items-center justify-center text-primary group-hover:scale-105 transition-transform">
                                <Newspaper className="h-5 w-5" />
                              </div>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-primary/80">
                                {blog.category || "Campus Story"}
                              </span>
                            </div>
                          )}
                          <div className="absolute top-3 right-3">
                            <Badge variant="outline" className="text-[10px] font-medium backdrop-blur-md bg-card/95 border-border/80 text-foreground shadow-xs">
                              {readMins} min read
                            </Badge>
                          </div>
                        </div>
                        <div className="p-5 flex-1 flex flex-col gap-2">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                            <Badge variant="outline" className="text-[10px] font-semibold bg-primary/8 text-primary border-primary/20">
                              {blog.category}
                            </Badge>
                            <span>{new Date(blog.publishedAt || blog.createdAt).toLocaleDateString()}</span>
                          </div>
                          <h3 className="text-sm font-bold text-foreground line-clamp-2 leading-snug group-hover:text-primary transition-colors">
                            {blog.title}
                          </h3>
                          <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed">{preview}</p>
                        </div>
                      </div>
                      <div className="px-5 py-3.5 border-t border-border/70 bg-muted/25 flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-foreground truncate">
                          {blog.author?.name || "Campus Author"}
                        </span>
                        <span className="text-primary font-semibold inline-flex items-center gap-1 shrink-0">
                          Read <ArrowRight className="h-3 w-3" />
                        </span>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* 8. Role Portals Showcase */}
        <section id="portals" className="py-12 px-4 sm:px-6 border-t border-border bg-muted/20">
          <div className="max-w-6xl mx-auto space-y-8">
            <div className="text-center space-y-2 max-w-xl mx-auto">
              <Badge variant="outline" className="text-[10px] text-primary border-primary/25">
                Private Authenticated Portals
              </Badge>
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                Role-Protected Digital Workspace
              </h2>
              <p className="text-xs text-muted-foreground">
                Every member logs into a dedicated portal tailored to their exact institutional role.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <Card className="rounded-xl border border-border bg-card shadow-xs">
                <CardHeader className="pb-3">
                  <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-2">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <CardTitle className="text-base font-bold">Super Admin</CardTitle>
                  <CardDescription className="text-xs">
                    Full institutional data control
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                    <span>Modify Students, Faculty &amp; Academics</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                    <span>Manage Attendance, Exams &amp; Payroll</span>
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-xl border border-border bg-card shadow-xs">
                <CardHeader className="pb-3">
                  <div className="h-10 w-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-2">
                    <Briefcase className="h-5 w-5" />
                  </div>
                  <CardTitle className="text-base font-bold">Faculty &amp; Teachers</CardTitle>
                  <CardDescription className="text-xs">
                    Academic activity &amp; profile hub
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                    <span>Create &amp; update teaching activities</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                    <span>Manage personal faculty profile</span>
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-xl border border-border bg-card shadow-xs">
                <CardHeader className="pb-3">
                  <div className="h-10 w-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-2">
                    <BookOpen className="h-5 w-5" />
                  </div>
                  <CardTitle className="text-base font-bold">Students</CardTitle>
                  <CardDescription className="text-xs">
                    Complete academic &amp; profile viewer
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                    <span>View routine, attendance, marks &amp; fees</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                    <span>Update personal profile details only</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>
      </main>

      {/* 9. Rich Institutional Contact Footer */}
      <footer id="contact" className="border-t border-border bg-card py-12 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 font-bold text-sm text-foreground">
              <div className="h-8 w-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
                <GraduationCap className="h-4 w-4" />
              </div>
              {schoolName}
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Dedicated single-institution academic campus providing transparent administration, faculty collaboration, and student excellence.
            </p>
          </div>

          <div className="space-y-2 text-xs">
            <p className="font-semibold text-foreground">Campus Address &amp; Hours</p>
            <p className="text-muted-foreground flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
              {institution?.address || "Motijheel Academic Campus, Dhaka-1000, Bangladesh"}
            </p>
            <p className="text-muted-foreground flex items-center gap-2">
              <Clock className="h-3.5 w-3.5 text-primary shrink-0" />
              Sunday – Thursday: 8:00 AM – 4:00 PM
            </p>
          </div>

          <div className="space-y-2 text-xs">
            <p className="font-semibold text-foreground">Admissions &amp; Helpdesk</p>
            <p className="text-muted-foreground flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 text-primary shrink-0" />
              {institution?.phone || "+880 2-9550112"}
            </p>
            <p className="text-muted-foreground flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 text-primary shrink-0" />
              {institution?.email || "admin@ideal.edu"}
            </p>
            <div className="pt-1">
              <Link href="/login" className="text-primary font-semibold hover:underline inline-flex items-center gap-1">
                Sign In to Campus Portal
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
        </div>
      </footer>

      {/* Public Notice Attachment Preview Modal */}
      <FormDialog
        open={Boolean(previewNotice)}
        onOpenChange={(open) => !open && setPreviewNotice(null)}
        title={previewNotice?.title || "Notice Attachment"}
        description="Official circular document preview."
        icon={FileText}
        badgeText={previewNotice?.isPdf ? "PDF Circular" : "Image Attachment"}
        maxWidth="2xl"
      >
        <div className="space-y-4">
          {previewNotice?.isPdf ? (
            <div className="rounded-xl border border-border overflow-hidden bg-muted/20">
              <iframe
                src={previewNotice.url}
                title={previewNotice.title}
                className="w-full h-[65vh]"
              />
            </div>
          ) : previewNotice ? (
            <div className="flex items-center justify-center rounded-xl border border-border bg-muted/20 p-3 max-h-[65vh] overflow-hidden">
              <img
                src={previewNotice.url}
                alt={previewNotice.title}
                className="max-w-full max-h-[60vh] object-contain rounded-lg"
              />
            </div>
          ) : null}

          <div className="flex items-center justify-between pt-2 border-t border-border/80">
            <a
              href={previewNotice?.url || "#"}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open in New Tab
            </a>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPreviewNotice(null)}
              className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer"
            >
              Close Preview
            </Button>
          </div>
        </div>
      </FormDialog>

      {/* Public Blog Reader Modal */}
      <FormDialog
        open={Boolean(readingPublicBlog)}
        onOpenChange={(open) => !open && setReadingPublicBlog(null)}
        title="Campus Story Reader"
        icon={Newspaper}
        badgeText={readingPublicBlog?.category || "Published"}
        maxWidth="4xl"
      >
        {readingPublicBlog && (
          <BlogArticleReader
            blog={readingPublicBlog}
            extraActions={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setReadingPublicBlog(null)}
                className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer ml-auto"
              >
                Close Article
              </Button>
            }
          />
        )}
      </FormDialog>
    </div>
  );
}
