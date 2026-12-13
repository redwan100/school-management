"use client";

import { useState, useEffect } from "react";
import { useAppSelector } from "@/redux/hooks";
import { useGetClassesQuery, useCreateAcademicEntityMutation } from "@/redux/api/baseApi";
import { Layers, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormDialog } from "@/components/common/FormDialog";

interface CreateClassModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (createdClass?: any) => void;
}

export function CreateClassModal({
  open,
  onOpenChange,
  onSuccess,
}: CreateClassModalProps) {
  const { activeTenantId } = useAppSelector((state) => state.auth);
  const { data: classesRes } = useGetClassesQuery({ tenantId: activeTenantId });
  const [createEntity, { isLoading: isCreating }] = useCreateAcademicEntityMutation();

  const existingCount = classesRes?.data?.length || 0;

  const [classNameInput, setClassNameInput] = useState("");
  const [orderIndex, setOrderIndex] = useState("11");
  const [sectionName, setSectionName] = useState("Section A");
  const [capacity, setCapacity] = useState("40");
  const [feedback, setFeedback] = useState("");
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    if (open) {
      setOrderIndex(String(existingCount + 1));
    }
  }, [open, existingCount]);

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classNameInput.trim()) return;

    setFeedback("");
    setIsError(false);

    try {
      const res = await createEntity({
        type: "CLASS",
        name: classNameInput.trim(),
        orderIndex: Number(orderIndex) || existingCount + 1,
        sectionName: sectionName.trim() || "Section A",
        capacity: Number(capacity) || 40,
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      setFeedback(`Class "${classNameInput.trim()}" created with ${sectionName.trim() || "Section A"}!`);
      setClassNameInput("");
      setSectionName("Section A");
      setCapacity("40");
      onSuccess?.(res?.data);
      setTimeout(() => {
        onOpenChange(false);
        setFeedback("");
      }, 1200);
    } catch (err: any) {
      setIsError(true);
      setFeedback(err?.data?.message || "Failed to create class. Make sure the class name is unique.");
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Create New Academic Class"
      description="Creates a new Grade Level with its initial Section for student admissions, attendance, and routine planning."
      icon={Layers}
      badgeText="Academic Setup"
      maxWidth="md"
    >
      <form onSubmit={handleCreateClass} className="space-y-4">
        {feedback && (
          <div
            className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
              !isError
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                : "bg-destructive/10 text-destructive border border-destructive/20"
            }`}
          >
            {!isError ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 space-y-1.5">
            <Label>Class Name *</Label>
            <Input
              placeholder="e.g. Class 11 (Science)"
              value={classNameInput}
              onChange={(e) => setClassNameInput(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>Sort Order</Label>
            <Input
              type="number"
              value={orderIndex}
              onChange={(e) => setOrderIndex(e.target.value)}
              min={1}
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Initial Section Name</Label>
            <Input
              placeholder="e.g. Section A"
              value={sectionName}
              onChange={(e) => setSectionName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Section Capacity</Label>
            <Input
              type="number"
              placeholder="40"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              min={5}
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={isCreating}
            className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer"
          >
            {isCreating ? "Creating..." : "Create Class"}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
