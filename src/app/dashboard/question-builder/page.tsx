import { Suspense } from "react";
import QuestionPaperBuilderWorkspace from "@/features/question-paper-builder/components/QuestionPaperBuilderWorkspace";

export default function QuestionBuilderPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-border/70 bg-card p-8 text-center text-xs text-muted-foreground">
          Loading Question Paper Builder...
        </div>
      }
    >
      <QuestionPaperBuilderWorkspace />
    </Suspense>
  );
}
