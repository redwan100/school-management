"use client";

import { useState } from "react";
import { useAppSelector } from "@/redux/hooks";
import { currencyFormatter } from "@/utils/currencyFormatter";
import {
  useGetLibraryBooksQuery,
  useAddBookMutation,
  useIssueBookMutation,
  useReturnBookMutation,
  useGetStudentsQuery,
  useGetTransportRoutesQuery,
  useCreateTransportRouteMutation,
} from "@/redux/api/baseApi";
import {
  Library,
  Bus,
  Plus,
  BookMarked,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Truck,
  RotateCcw,
  BookOpen,
  UserCheck,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import { ShadcnSelect } from "@/components/ui/form-field";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { MetricCard } from "@/components/common/MetricCard";
import { DashboardBanner } from "@/components/common/DashboardBanner";
import { FormDialog } from "@/components/common/FormDialog";

export default function LibraryTransportModule() {
  const { activeTenantId, activeTenantName, activeRole } = useAppSelector((state) => state.auth);
  const isStudentOrParent = activeRole === "STUDENT" || activeRole === "PARENT";
  const [activeSubTab, setActiveSubTab] = useState<"library" | "circulation" | "transport">("library");

  // Library Queries & Mutations
  const { data: booksResponse, isLoading: booksLoading, refetch: refetchBooks } = useGetLibraryBooksQuery({
    tenantId: activeTenantId,
  });
  const { data: studentsResponse } = useGetStudentsQuery(
    { tenantId: activeTenantId },
    { skip: isStudentOrParent }
  );

  const [addBook, { isLoading: isAddingBook }] = useAddBookMutation();
  const [issueBook, { isLoading: isIssuing }] = useIssueBookMutation();
  const [returnBook, { isLoading: isReturning }] = useReturnBookMutation();

  // Transport Queries & Mutations
  const { data: transportResponse, isLoading: transportLoading, refetch: refetchRoutes } = useGetTransportRoutesQuery({
    tenantId: activeTenantId,
  });
  const [createTransportRoute, { isLoading: isCreatingRoute }] = useCreateTransportRouteMutation();

  // Modals & States
  const [showBookModal, setShowBookModal] = useState(false);
  const [bookTitle, setBookTitle] = useState("");
  const [bookAuthor, setBookAuthor] = useState("");
  const [bookIsbn, setBookIsbn] = useState("");
  const [bookCategory, setBookCategory] = useState("Science");
  const [bookCopies, setBookCopies] = useState("5");

  const [showIssueModal, setShowIssueModal] = useState(false);
  const [selectedBookForIssue, setSelectedBookForIssue] = useState<any>(null);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [dueDate, setDueDate] = useState("");

  const [showRouteModal, setShowRouteModal] = useState(false);
  const [routeName, setRouteName] = useState("");
  const [startPoint, setStartPoint] = useState("");
  const [endPoint, setEndPoint] = useState("");
  const [fareMonthly, setFareMonthly] = useState("1200");

  const [feedback, setFeedback] = useState("");

  const books = booksResponse?.data || [];
  const students = studentsResponse?.data || [];
  const routes = transportResponse?.data || [];

  // Extract all active book issues across all books
  const allIssues = books.flatMap((b: any) =>
    (b.issues || []).map((iss: any) => ({
      ...iss,
      bookTitle: b.title,
      author: b.author,
    }))
  );

  const activeIssues = allIssues.filter((i: any) => i.status !== "RETURNED");

  const handleAddBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookTitle || !bookAuthor) return;

    try {
      const res = await addBook({
        title: bookTitle,
        author: bookAuthor,
        isbn: bookIsbn || undefined,
        category: bookCategory,
        totalCopies: Number(bookCopies) || 5,
        availableCopies: Number(bookCopies) || 5,
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setFeedback("Book accessioned into library catalog!");
        setBookTitle("");
        setBookAuthor("");
        setBookIsbn("");
        refetchBooks();
        setTimeout(() => {
          setShowBookModal(false);
          setFeedback("");
        }, 1500);
      }
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to add book.");
    }
  };

  const handleIssueBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBookForIssue) return;

    try {
      const chosenStudent = selectedStudentId || students[0]?.id;
      const res = await issueBook({
        bookId: selectedBookForIssue.id,
        studentId: chosenStudent,
        dueDate: dueDate || undefined,
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setFeedback(res.message || "Book successfully issued to borrower!");
        setShowIssueModal(false);
        refetchBooks();
        setTimeout(() => setFeedback(""), 2500);
      }
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to issue book.");
    }
  };

  const handleReturnBook = async (issueId: string) => {
    try {
      const res = await returnBook({
        issueId,
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setFeedback(res.message || "Book returned to library circulation!");
        refetchBooks();
        setTimeout(() => setFeedback(""), 2500);
      }
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to return book.");
    }
  };

  const handleCreateRouteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!routeName || !startPoint || !endPoint) return;

    try {
      const res = await createTransportRoute({
        routeName,
        startPoint,
        endPoint,
        fareMonthly: Number(fareMonthly) || 0,
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setFeedback("Transport route created successfully!");
        setRouteName("");
        setStartPoint("");
        setEndPoint("");
        refetchRoutes();
        setTimeout(() => {
          setShowRouteModal(false);
          setFeedback("");
        }, 1500);
      }
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to create transport route.");
    }
  };

  return (
    <div className="space-y-6">
      <DashboardBanner
        badgeText="Campus Infrastructure"
        title="Library Circulation & Transport Operations"
        description={`Manage books, borrower circulation issues, returns, and campus bus routes for ${activeTenantName}.`}
        buttonText={
          activeRole === "STUDENT"
            ? undefined
            : activeSubTab === "transport"
            ? "Configure New Route"
            : "Add Book to Catalog"
        }
        onButtonClick={() => {
          if (activeSubTab === "transport") setShowRouteModal(true);
          else setShowBookModal(true);
        }}
      />

      {/* Sub Tabs Selector */}
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <button
          onClick={() => setActiveSubTab("library")}
          className={`h-9 px-4 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
            activeSubTab === "library"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <Library className="h-4 w-4" />
          Book Catalog ({books.length})
        </button>
        <button
          onClick={() => setActiveSubTab("circulation")}
          className={`h-9 px-4 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
            activeSubTab === "circulation"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <BookOpen className="h-4 w-4" />
          {isStudentOrParent ? `My Borrowed Books (${activeIssues.length})` : `Borrower Issues & Circulation (${activeIssues.length})`}
        </button>
        <button
          onClick={() => setActiveSubTab("transport")}
          className={`h-9 px-4 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
            activeSubTab === "transport"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <Bus className="h-4 w-4" />
          Transport & Fleet ({routes.length})
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Catalog Titles"
          value={books.length.toString()}
          description="Total books registered"
          icon={BookMarked}
        />
        <MetricCard
          title="Available Stock"
          value={books.reduce((acc: number, curr: any) => acc + (curr.availableCopies || 0), 0).toString()}
          description="In-stock volumes"
          icon={Library}
        />
        <MetricCard
          title="Active Issues"
          value={activeIssues.length.toString()}
          description="Borrowed by students/staff"
          icon={BookOpen}
        />
        <MetricCard
          title="Bus Routes"
          value={routes.length.toString()}
          description="Designated transit corridors"
          icon={MapPin}
        />
      </div>

      {feedback && (
        <div className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
          feedback.includes("success") || feedback.includes("accessioned") || feedback.includes("issued") || feedback.includes("returned")
            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
            : "bg-destructive/10 text-destructive border border-destructive/20"
        }`}>
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Content based on sub-tab */}
      {activeSubTab === "library" ? (
        <Card className="rounded-xl border border-border bg-card shadow-xs">
          <CardHeader className="pb-3 border-b border-border flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base font-semibold text-foreground">
                Library Book Catalog
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                All books, volumes, and circulation availability in the institutional library.
              </CardDescription>
            </div>
            {activeRole !== "STUDENT" && (
              <Button
                size="sm"
                onClick={() => setShowBookModal(true)}
                className="h-8 rounded-lg px-2.5 text-xs font-medium cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                Add Book
              </Button>
            )}
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow className="border-b border-border hover:bg-transparent">
                    <TableHead className="text-xs font-semibold text-muted-foreground">Book Title</TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">Author</TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">Category</TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">Total Copies</TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">Available</TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {booksLoading ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-xs text-muted-foreground">
                        Loading book catalog...
                      </TableCell>
                    </TableRow>
                  ) : books.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-xs text-muted-foreground">
                        No books registered in library catalog yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    books.map((b: any) => (
                      <TableRow key={b.id} className="border-b border-border/50 hover:bg-muted/30">
                        <TableCell className="font-medium text-xs text-foreground">
                          {b.title}
                          <span className="block text-[10px] text-muted-foreground">
                            ISBN: {b.isbn || "N/A"}
                          </span>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {b.author}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[10px] text-primary">
                            {b.category || "General"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-foreground">
                          {b.totalCopies}
                        </TableCell>
                        <TableCell className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                          {b.availableCopies}
                        </TableCell>
                        <TableCell className="text-right">
                          {activeRole !== "STUDENT" && b.availableCopies > 0 ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setSelectedBookForIssue(b);
                                setShowIssueModal(true);
                              }}
                              className="h-7 px-2 text-[11px] rounded-md font-medium cursor-pointer"
                            >
                              Issue Book
                            </Button>
                          ) : (
                            <Badge
                              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                b.availableCopies > 0
                                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                                  : "bg-destructive/15 text-destructive border border-destructive/30"
                              }`}
                            >
                              {b.availableCopies > 0 ? "In Stock" : "Checked Out"}
                            </Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ) : activeSubTab === "circulation" ? (
        <Card className="rounded-xl border border-border bg-card shadow-xs">
          <CardHeader className="pb-3 border-b border-border">
            <CardTitle className="text-base font-semibold text-foreground">
              Borrower Circulation Ledger
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Currently issued books, student borrower identities, due dates, and return check-in.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow className="border-b border-border hover:bg-transparent">
                    <TableHead className="text-xs font-semibold text-muted-foreground">Book</TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">Borrower</TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">Issue Date</TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">Due Date</TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">Status</TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {allIssues.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-xs text-muted-foreground">
                        No books currently on loan.
                      </TableCell>
                    </TableRow>
                  ) : (
                    allIssues.map((iss: any) => (
                      <TableRow key={iss.id} className="border-b border-border/50 hover:bg-muted/30">
                        <TableCell className="text-xs font-medium text-foreground">
                          {iss.bookTitle}
                        </TableCell>
                        <TableCell className="text-xs font-semibold text-foreground">
                          {iss.student?.user?.name || iss.staff?.user?.name || "Student Borrower"}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {new Date(iss.issueDate).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {new Date(iss.dueDate).toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                              iss.status === "RETURNED"
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                                : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30"
                            }`}
                          >
                            {iss.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {activeRole !== "STUDENT" && iss.status !== "RETURNED" && (
                            <Button
                              size="sm"
                              onClick={() => handleReturnBook(iss.id)}
                              disabled={isReturning}
                              className="h-7 px-2.5 text-[11px] rounded-md font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
                            >
                              <RotateCcw className="h-3 w-3 mr-1" />
                              Return Book
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="rounded-xl border border-border bg-card shadow-xs">
          <CardHeader className="pb-3 border-b border-border flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base font-semibold text-foreground">
                School Transport Routes
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Designated transit corridors, pickup points, and monthly fare structures.
              </CardDescription>
            </div>
            {activeRole !== "STUDENT" && (
              <Button
                size="sm"
                onClick={() => setShowRouteModal(true)}
                className="h-8 rounded-lg px-2.5 text-xs font-medium cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                New Route
              </Button>
            )}
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow className="border-b border-border hover:bg-transparent">
                    <TableHead className="text-xs font-semibold text-muted-foreground">Route Name</TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">Start Origin</TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">End Destination</TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">Monthly Fare</TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground text-right">Fleet Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transportLoading ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-8 text-xs text-muted-foreground">
                        Loading transport routes...
                      </TableCell>
                    </TableRow>
                  ) : routes.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-8 text-xs text-muted-foreground">
                        No transport routes configured yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    routes.map((r: any) => (
                      <TableRow key={r.id} className="border-b border-border/50 hover:bg-muted/30">
                        <TableCell className="font-semibold text-xs text-foreground flex items-center gap-2">
                          <Bus className="h-4 w-4 text-primary shrink-0" />
                          {r.routeName}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {r.startPoint}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {r.endPoint}
                        </TableCell>
                        <TableCell className="text-xs font-bold text-foreground">
                          {currencyFormatter(r.fareMonthly)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge className="rounded-md px-2 py-0.5 text-[11px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                            Active Corridor
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Add Book Modal */}
      <FormDialog
        open={showBookModal}
        onOpenChange={setShowBookModal}
        title="Add Book to Catalog"
        description="Catalog new library volumes for student borrowing."
        icon={Library}
        maxWidth="lg"
      >
        <form onSubmit={handleAddBookSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Book Title *</Label>
            <Input
              placeholder="e.g. Higher Secondary Physics: Mechanics"
              value={bookTitle}
              onChange={(e) => setBookTitle(e.target.value)}
              className="h-9 rounded-lg text-xs"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>Author *</Label>
            <Input
              placeholder="e.g. Dr. Shahjahan Tapan"
              value={bookAuthor}
              onChange={(e) => setBookAuthor(e.target.value)}
              className="h-9 rounded-lg text-xs"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Input
                value={bookCategory}
                onChange={(e) => setBookCategory(e.target.value)}
                className="h-9 rounded-lg text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Total Copies</Label>
              <Input
                type="number"
                min={1}
                value={bookCopies}
                onChange={(e) => setBookCopies(e.target.value)}
                className="h-9 rounded-lg text-xs"
                required
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/80">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowBookModal(false)}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isAddingBook}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isAddingBook ? "Adding..." : "Add to Library"}
            </Button>
          </div>
        </form>
      </FormDialog>

      {/* Issue Book Modal */}
      <FormDialog
        open={showIssueModal && Boolean(selectedBookForIssue)}
        onOpenChange={setShowIssueModal}
        title="Issue Book to Student"
        description={`${selectedBookForIssue?.title || "Book"} (${selectedBookForIssue?.availableCopies || 0} available)`}
        icon={BookOpen}
        maxWidth="md"
      >
        <form onSubmit={handleIssueBookSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Select Student Borrower *</Label>
            <ShadcnSelect
              value={selectedStudentId}
              onValueChange={setSelectedStudentId}
              placeholder="Select student"
              options={students.map((st: any) => ({
                value: st.id,
                label: `${st.user?.name} (Roll: ${st.rollNumber}) • ${st.gradeLevel?.name}`,
              }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Return Due Date</Label>
            <DatePicker
              value={dueDate}
              onChange={setDueDate}
              placeholder="Select due date"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/80">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowIssueModal(false)}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isIssuing}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isIssuing ? "Issuing..." : "Confirm Issue"}
            </Button>
          </div>
        </form>
      </FormDialog>

      {/* Create Route Modal */}
      <FormDialog
        open={showRouteModal}
        onOpenChange={setShowRouteModal}
        title="Configure Transport Route"
        description="Set up pickup corridors, stop destinations, and monthly fees."
        icon={Bus}
        maxWidth="lg"
      >
        <form onSubmit={handleCreateRouteSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Route Name *</Label>
            <Input
              placeholder="e.g. Route 4 - Dhanmondi to School"
              value={routeName}
              onChange={(e) => setRouteName(e.target.value)}
              className="h-9 rounded-lg text-xs"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Start Origin *</Label>
              <Input
                placeholder="e.g. Dhanmondi 27"
                value={startPoint}
                onChange={(e) => setStartPoint(e.target.value)}
                className="h-9 rounded-lg text-xs"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>End Point *</Label>
              <Input
                placeholder="e.g. School Gate 1"
                value={endPoint}
                onChange={(e) => setEndPoint(e.target.value)}
                className="h-9 rounded-lg text-xs"
                required
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Monthly Student Fare (BDT)</Label>
            <Input
              type="number"
              value={fareMonthly}
              onChange={(e) => setFareMonthly(e.target.value)}
              className="h-9 rounded-lg text-xs"
              required
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/80">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowRouteModal(false)}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isCreatingRoute}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isCreatingRoute ? "Saving..." : "Save Route"}
            </Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
