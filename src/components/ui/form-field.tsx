"use client"

import * as React from "react"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { AlertCircle } from "lucide-react"

// Generic FormItem container
export interface FormItemProps extends React.HTMLAttributes<HTMLDivElement> {
  label?: string
  required?: boolean
  description?: string
  error?: string
  icon?: React.ComponentType<{ className?: string }>
}

export function FormItem({
  label,
  required,
  description,
  error,
  icon: Icon,
  className,
  children,
  ...props
}: FormItemProps) {
  return (
    <div className={cn("space-y-1.5", className)} {...props}>
      {label && (
        <Label className="flex items-center gap-1.5 text-xs font-medium text-foreground">
          {Icon && <Icon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />}
          <span>{label}</span>
          {required && <span className="text-destructive">*</span>}
        </Label>
      )}
      {children}
      {description && !error && (
        <p className="text-[11px] text-muted-foreground">{description}</p>
      )}
      {error && (
        <p className="text-[11px] text-destructive flex items-center gap-1 font-medium">
          <AlertCircle className="h-3 w-3 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  )
}

// Reusable Labeled Switch
export interface FormSwitchProps {
  label: string
  description?: string
  checked?: boolean
  defaultChecked?: boolean
  onCheckedChange?: (checked: boolean) => void
  disabled?: boolean
  className?: string
  icon?: React.ComponentType<{ className?: string }>
}

export function FormSwitch({
  label,
  description,
  checked,
  defaultChecked,
  onCheckedChange,
  disabled,
  className,
  icon: Icon,
}: FormSwitchProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 p-3 rounded-lg border border-border bg-card transition-colors",
        disabled && "opacity-50 cursor-not-allowed",
        className
      )}
    >
      <div className="space-y-0.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
          {Icon && <Icon className="h-3.5 w-3.5 text-primary shrink-0" />}
          <span>{label}</span>
        </div>
        {description && (
          <p className="text-[11px] text-muted-foreground leading-normal">{description}</p>
        )}
      </div>
      <Switch
        checked={checked}
        defaultChecked={defaultChecked}
        onCheckedChange={(val) => onCheckedChange?.(val)}
        disabled={disabled}
      />
    </div>
  )
}

// Reusable Labeled Checkbox
export interface FormCheckboxProps {
  label: string
  description?: string
  checked?: boolean
  defaultChecked?: boolean
  onCheckedChange?: (checked: boolean) => void
  disabled?: boolean
  className?: string
}

export function FormCheckbox({
  label,
  description,
  checked,
  defaultChecked,
  onCheckedChange,
  disabled,
  className,
}: FormCheckboxProps) {
  return (
    <label
      className={cn(
        "flex items-start gap-2.5 cursor-pointer text-xs select-none",
        disabled && "opacity-50 cursor-not-allowed",
        className
      )}
    >
      <Checkbox
        checked={checked}
        defaultChecked={defaultChecked}
        onCheckedChange={(val) => onCheckedChange?.(val)}
        disabled={disabled}
        className="mt-0.5"
      />
      <div className="space-y-0.5">
        <span className="font-medium text-foreground">{label}</span>
        {description && (
          <p className="text-[11px] text-muted-foreground leading-normal">{description}</p>
        )}
      </div>
    </label>
  )
}

// Reusable Shadcn Select Component
export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface ShadcnSelectProps {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  disabled?: boolean
  className?: string
  size?: "sm" | "default"
}

const EMPTY_SENTINEL = "__EMPTY__"

export function ShadcnSelect({
  value,
  defaultValue,
  onValueChange,
  options,
  placeholder = "Select an option",
  disabled,
  className,
  size = "default",
}: ShadcnSelectProps) {
  const encode = (v?: string) => (v === "" ? EMPTY_SENTINEL : v)
  const decode = (v: string | null) => (v === EMPTY_SENTINEL || v === null ? "" : v)

  const currentVal = value !== undefined ? value : defaultValue
  const selectedOption = options.find((opt) => opt.value === currentVal)

  return (
    <Select
      value={value !== undefined ? encode(value) : undefined}
      defaultValue={defaultValue !== undefined ? encode(defaultValue) : undefined}
      onValueChange={(val) => onValueChange?.(decode(val as string | null))}
      disabled={disabled}
    >
      <SelectTrigger size={size} className={className}>
        <SelectValue placeholder={placeholder}>
          {selectedOption ? selectedOption.label : placeholder}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.map((opt) => (
          <SelectItem
            key={opt.value || EMPTY_SENTINEL}
            value={encode(opt.value) as string}
            disabled={opt.disabled}
          >
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
