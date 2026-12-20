"use client";

import { useState } from "react";
import { useAppSelector } from "@/redux/hooks";
import { useCreateExamGroupMutation } from "@/redux/api/baseApi";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { UimCalender } from "@/components/icons/UimCalenderIcon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import { FormSwitch } from "@/components/ui/form-field";
import { FormDialog } from "@/components/common/FormDialog";

interface CreateExamModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (createdExam: any) => void;
}

export function CreateExamModal({
  open,
  onOpenChange,
  onSuccess,
}: CreateExamModalProps) {
  const { activeTenantId } = useAppSelector((state) => state.auth);
  const [createExamGroup, { isLoading }] = useCreateExamGroupMutation();

  const today = new Date().toISOString().split("T")[0];
  const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0];

  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(nextWeek);
  const [isPublished, setIsPublished] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  const presets = [
    "Half-Yearly Examination 2026",
    "Annual Final Examination 2026",
    "2nd Term Evaluation 2026",
    "Model Test 2026",
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!name.trim()) {
      setFeedback({ type: "error", text: "Please enter an exam term name." });
      return;
    }

    try {
      const res = await createExamGroup({
        name: name.trim(),
        startDate,
        endDate,
        isPublished,
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      setFeedback({
        type: "success",
        text: res?.message || `Exam "${name.trim()}" created successfully!`,
      });

      const createdExam = res?.data;
      setName("");
      onSuccess?.(createdExam);

      setTimeout(() => {
        onOpenChange(false);
        setFeedback(null);
      }, 700);
    } catch (err: any) {
      setFeedback({
        type: "error",
        text: err?.data?.message || "Failed to create exam term.",
      });
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={(val) => {
        if (!val) setFeedback(null);
        onOpenChange(val);
      }}
      title="Create Examination Term"
      description="Define a new examination session (e.g. Half-Yearly, Annual Final) for marks entry and result sheets."
      icon={UimCalender}
      badgeText="Admin Only"
      maxWidth="md"
      footer={
        <div className="flex items-center justify-end gap-2 w-full">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="create-exam-group-form"
            disabled={isLoading || !name.trim()}
            className="h-9 rounded-lg px-4 text-xs font-semibold cursor-pointer"
          >
            {isLoading ? "Creating..." : "Create Exam"}
          </Button>
        </div>
      }
    >
      <form id="create-exam-group-form" onSubmit={handleSubmit} className="space-y-4">
        {feedback && (
          <div
            className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
              feedback.type === "success"
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                : "bg-destructive/10 text-destructive border border-destructive/20"
            }`}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="space-y-2">
          <Label>Exam Term Name *</Label>
          <Input
            placeholder="e.g. Annual Final Examination 2026"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-9 text-xs"
            required
          />
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {presets.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setName(preset)}
                className="text-[10px] px-2 py-0.5 rounded-full border border-border bg-muted/50 hover:bg-primary/10 hover:border-primary/30 text-muted-foreground hover:text-primary transition-colors cursor-pointer"
              >
                + {preset}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Start Date *</Label>
            <DatePicker
              value={startDate}
              onChange={(val) => {
                setStartDate(val);
                if (endDate && val > endDate) setEndDate(val);
              }}
              placeholder="Select start date"
            />
          </div>
          <div className="space-y-1.5">
            <Label>End Date *</Label>
            <DatePicker
              value={endDate}
              minDate={startDate || undefined}
              onChange={setEndDate}
              placeholder="Select end date"
            />
          </div>
        </div>

        <FormSwitch
          label="Active / Published Exam Session"
          description="Make this examination available immediately for result sheet creation"
          checked={isPublished}
          onCheckedChange={setIsPublished}
        />
      </form>
    </FormDialog>
  );
}
