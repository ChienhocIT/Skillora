"use client";

import * as React from "react";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/** Asks for a short written answer, such as the reason for a rejection, before running an action. */
export function ReasonDialog({
  title,
  description,
  onConfirm,
  disabled,
  actionLabel = "Reject",
  reasonLabel = "Reason for rejection",
  confirmLabel = "Confirm Rejection",
  placeholder = "e.g. Please provide high-quality video content...",
  variant = "destructive",
  maxLength = 1000,
}: {
  title: string;
  description: string;
  onConfirm: (reason: string) => void;
  disabled?: boolean;
  actionLabel?: string;
  reasonLabel?: string;
  confirmLabel?: string;
  placeholder?: string;
  variant?: "default" | "destructive";
  maxLength?: number;
}) {
  const [reason, setReason] = React.useState("");
  const [open, setOpen] = React.useState(false);

  const handleConfirm = () => {
    if (!reason.trim()) return;
    onConfirm(reason.trim());
    setOpen(false);
    setReason("");
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant={variant}>
          {variant === "destructive" ? <X className="mr-2 h-4 w-4" /> : null}
          {actionLabel}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2 py-2">
          <Label htmlFor="reject-reason">{reasonLabel}</Label>
          <Textarea
            id="reject-reason"
            placeholder={placeholder}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={maxLength}
            rows={4}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button
            variant={variant}
            onClick={handleConfirm}
            disabled={!reason.trim() || disabled}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
