"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface FormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  icon?: React.ComponentType<{ className?: string }>;
  badgeText?: string;
  maxWidth?: "sm" | "md" | "lg" | "xl" | "2xl" | "4xl";
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

const maxWidthMap = {
  sm: "sm:max-w-sm",
  md: "sm:max-w-md",
  lg: "sm:max-w-lg",
  xl: "sm:max-w-xl",
  "2xl": "sm:max-w-2xl",
  "4xl": "sm:max-w-4xl",
};

export function FormDialog({
  open,
  onOpenChange,
  title,
  description,
  icon: Icon,
  badgeText,
  maxWidth = "lg",
  children,
  footer,
  className,
}: FormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          maxWidthMap[maxWidth],
          "flex flex-col max-h-[90dvh] overflow-hidden p-4 sm:p-6 gap-3",
          className
        )}
      >
        <DialogHeader className="min-w-0 shrink-0">
          <div className="flex items-center justify-between gap-2 pr-6 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              {Icon && (
                <div className="p-1.5 rounded-lg bg-primary/10 text-primary shrink-0">
                  <Icon className="h-4 w-4" />
                </div>
              )}
              <DialogTitle className="truncate">{title}</DialogTitle>
            </div>
            {badgeText && (
              <Badge variant="outline" className="text-[10px] shrink-0">
                {badgeText}
              </Badge>
            )}
          </div>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>

        <div className="py-1 min-w-0 w-full flex-1 min-h-0 overflow-y-auto pr-1">{children}</div>

        {footer && <DialogFooter className="shrink-0 pt-2 border-t border-border/80">{footer}</DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}
