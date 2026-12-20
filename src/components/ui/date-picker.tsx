"use client";

import * as React from "react";
import { X } from "lucide-react";
import type { Matcher } from "react-day-picker";
import { UimCalender } from "@/components/icons/UimCalenderIcon";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export function parseIsoDateLocal(value?: string | null): Date | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const d = new Date(year, month, day);
    return isNaN(d.getTime()) ? undefined : d;
  }
  const parsed = new Date(trimmed);
  return isNaN(parsed.getTime()) ? undefined : parsed;
}

export function formatDateToIsoLocal(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export interface DatePickerProps {
  id?: string;
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  minDate?: string;
  maxDate?: string;
  disabledDays?: number[]; // 0=Sun..6=Sat
  disabledDates?: string[]; // Specific YYYY-MM-DD dates to disable
  isDateDisabled?: (isoDate: string) => boolean;
  disabled?: boolean;
  clearable?: boolean;
  className?: string;
  align?: "start" | "center" | "end";
  "aria-label"?: string;
}

export function DatePicker({
  id,
  value,
  onChange,
  placeholder = "Select date",
  minDate,
  maxDate,
  disabledDays,
  disabledDates,
  isDateDisabled,
  disabled = false,
  clearable = false,
  className,
  align = "start",
  "aria-label": ariaLabel,
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false);

  const selectedDate = React.useMemo(() => parseIsoDateLocal(value), [value]);
  const minDateObj = React.useMemo(() => parseIsoDateLocal(minDate), [minDate]);
  const maxDateObj = React.useMemo(() => parseIsoDateLocal(maxDate), [maxDate]);

  const disabledMatchers = React.useMemo<Matcher[]>(() => {
    const matchers: Matcher[] = [];
    if (minDateObj) matchers.push({ before: minDateObj });
    if (maxDateObj) matchers.push({ after: maxDateObj });
    if (disabledDays && disabledDays.length > 0) {
      matchers.push({ dayOfWeek: disabledDays });
    }
    if (disabledDates && disabledDates.length > 0) {
      const parsedDisabled = disabledDates
        .map((d) => parseIsoDateLocal(d))
        .filter((d): d is Date => Boolean(d));
      if (parsedDisabled.length > 0) {
        matchers.push(...parsedDisabled);
      }
    }
    if (isDateDisabled) {
      matchers.push((date: Date) => isDateDisabled(formatDateToIsoLocal(date)));
    }
    return matchers;
  }, [minDateObj, maxDateObj, disabledDays, disabledDates, isDateDisabled]);

  const startMonth = React.useMemo(
    () => minDateObj ?? new Date(1950, 0),
    [minDateObj]
  );
  const endMonth = React.useMemo(
    () => maxDateObj ?? new Date(2035, 11),
    [maxDateObj]
  );

  const handleSelect = (picked: Date | undefined) => {
    if (!picked) return;
    if (disabledDays && disabledDays.includes(picked.getDay())) {
      return;
    }
    const formatted = formatDateToIsoLocal(picked);
    if (disabledDates && disabledDates.includes(formatted)) {
      return;
    }
    if (isDateDisabled && isDateDisabled(formatted)) {
      return;
    }
    if (maxDate && formatted > maxDate) {
      onChange?.(formatted);
      setOpen(false);
      return;
    }
    if (minDate && formatted < minDate) {
      onChange?.(formatted);
      setOpen(false);
      return;
    }
    onChange?.(formatted);
    setOpen(false);
  };

  return (
    <div className="relative flex items-center w-full">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="outline"
              id={id}
              disabled={disabled}
              aria-label={ariaLabel}
              className={cn(
                "w-full h-9 justify-start text-left font-normal text-xs rounded-lg bg-card border-border/80 px-3 gap-2 cursor-pointer",
                !selectedDate && "text-muted-foreground",
                clearable && selectedDate && "pr-8",
                className
              )}
            >
              <UimCalender className="h-3.5 w-3.5 text-primary/80 shrink-0" />
              <span className="truncate">
                {selectedDate ? selectedDate.toLocaleDateString() : placeholder}
              </span>
            </Button>
          }
        />
        <PopoverContent className="w-auto overflow-hidden p-0" align={align}>
          <Calendar
            mode="single"
            selected={selectedDate}
            defaultMonth={selectedDate ?? maxDateObj ?? new Date()}
            startMonth={startMonth}
            endMonth={endMonth}
            captionLayout="dropdown"
            disabled={disabledMatchers.length > 0 ? disabledMatchers : undefined}
            onSelect={handleSelect}
          />
        </PopoverContent>
      </Popover>

      {clearable && selectedDate && !disabled && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onChange?.("");
          }}
          aria-label="Clear date"
          title="Clear date"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer z-10"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}
