"use client";

import * as React from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { IcTwotoneDelete } from "@/components/icons/TrashDuoIcon";
import { cn } from "@/lib/utils";

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void | Promise<void>;
  title?: string;
  description?: string;
  itemName?: string;
  itemMeta?: string;
  warningText?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "destructive" | "warning" | "default";
  isLoading?: boolean;
  badgeText?: string;
  icon?: React.ComponentType<{ className?: string }>;
}

/**
 * Reusable shadcn confirmation dialog for destructive or critical actions.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  onConfirm,
  title = "Confirm Deletion",
  description = "Are you sure you want to proceed with this action?",
  itemName,
  itemMeta,
  warningText,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  variant = "destructive",
  isLoading = false,
  badgeText,
  icon: CustomIcon,
}: ConfirmDialogProps) {
  const isDestructive = variant === "destructive";
  const isWarning = variant === "warning";

  const Icon = CustomIcon || (isDestructive ? IcTwotoneDelete : AlertTriangle);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!isLoading) onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md rounded-2xl p-5 sm:p-6 gap-4">
        <DialogHeader className="min-w-0">
          <div className="flex items-start justify-between gap-2 pr-6">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={cn(
                  "h-10 w-10 rounded-xl flex items-center justify-center shrink-0 border",
                  isDestructive
                    ? "bg-destructive/12 text-destructive border-destructive/25"
                    : isWarning
                    ? "bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/25"
                    : "bg-primary/12 text-primary border-primary/25"
                )}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-base font-bold text-foreground truncate">
                  {title}
                </DialogTitle>
                {badgeText && (
                  <Badge
                    variant="outline"
                    className={cn(
                      "mt-1 text-[10px] font-semibold",
                      isDestructive
                        ? "bg-destructive/8 text-destructive border-destructive/25"
                        : "bg-muted text-muted-foreground border-border"
                    )}
                  >
                    {badgeText}
                  </Badge>
                )}
              </div>
            </div>
          </div>
          {description && (
            <DialogDescription className="text-xs text-muted-foreground leading-relaxed pt-1">
              {description}
            </DialogDescription>
          )}
        </DialogHeader>

        {(itemName || warningText) && (
          <div className="space-y-2.5">
            {itemName && (
              <div className="rounded-xl border border-border/80 bg-muted/35 p-3 space-y-0.5">
                <p className="text-xs font-bold text-foreground truncate">{itemName}</p>
                {itemMeta && (
                  <p className="text-[11px] text-muted-foreground truncate">{itemMeta}</p>
                )}
              </div>
            )}

            {warningText && (
              <div
                className={cn(
                  "rounded-xl border p-3 text-[11px] leading-relaxed flex items-start gap-2",
                  isDestructive
                    ? "border-destructive/25 bg-destructive/8 text-destructive"
                    : "border-amber-500/25 bg-amber-500/10 text-amber-800 dark:text-amber-200"
                )}
              >
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{warningText}</span>
              </div>
            )}
          </div>
        )}

        <DialogFooter className="pt-2 border-t border-border/70 flex flex-row items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isLoading}
            onClick={() => onOpenChange(false)}
            className="h-9 rounded-xl px-4 text-xs font-semibold cursor-pointer"
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={isDestructive ? "destructive" : "default"}
            size="sm"
            disabled={isLoading}
            onClick={onConfirm}
            className="h-9 rounded-xl px-4 text-xs font-semibold cursor-pointer gap-1.5"
          >
            {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
