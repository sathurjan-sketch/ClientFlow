"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, LogOut, RotateCcw, Sparkles } from "lucide-react";
import { resetDemoWorkspaceAction } from "@/actions/demo";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";

export function DemoWorkspaceBanner() {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isResetting, startResetTransition] = useTransition();
  const [isExiting, setIsExiting] = useState(false);
  const [feedback, setFeedback] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  function handleConfirmReset() {
    setFeedback(null);
    startResetTransition(async () => {
      const result = await resetDemoWorkspaceAction();
      setFeedback(result);
      if (result.success) {
        setConfirmOpen(false);
        router.refresh();
      }
    });
  }

  return (
    <>
      <div className="border-b border-accent-border/70 bg-accent-soft/80 px-4 py-2 sm:px-6 lg:px-8 print:hidden">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] bg-accent text-accent-foreground">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <p className="truncate text-xs font-semibold text-heading sm:text-[13px]">
              Demo Workspace &mdash; Studio Aura (Sample Data)
            </p>
            <Badge variant="accent" className="hidden sm:inline-flex">
              Interactive Preview
            </Badge>
            {feedback?.success ? (
              <span className="hidden items-center gap-1 text-xs font-medium text-success md:inline-flex">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{feedback.message}</span>
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setFeedback(null);
                setConfirmOpen(true);
              }}
              className="min-h-[32px] h-8 px-2.5 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Reset Demo</span>
            </Button>

            <form
              action="/api/demo/exit"
              method="POST"
              onSubmit={() => setIsExiting(true)}
            >
              <Button
                type="submit"
                variant="outline"
                size="sm"
                isLoading={isExiting}
                className="min-h-[32px] h-8 px-2.5 text-xs"
              >
                {!isExiting ? (
                  <LogOut className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                ) : null}
                <span>Exit Demo</span>
              </Button>
            </form>
          </div>
        </div>
      </div>

      <Dialog
        open={confirmOpen}
        onClose={() => !isResetting && setConfirmOpen(false)}
        title="Reset Demo Workspace Data?"
        subtitle="Studio Aura — Colombo"
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          {feedback && !feedback.success ? (
            <Alert variant="danger">{feedback.message}</Alert>
          ) : null}
          <Alert variant="warning">
            This will restore the original demo workspace data. Any changes made
            during this demo session will be replaced with the fresh sample
            dataset.
          </Alert>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isResetting}
              onClick={() => setConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              isLoading={isResetting}
              onClick={handleConfirmReset}
            >
              {isResetting ? "Restoring..." : "Restore Sample Data"}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
