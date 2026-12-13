"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/ui/Button";

type ExploreDemoButtonProps = {
  label?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
};

export function ExploreDemoButton({
  label = "Explore Demo",
  variant = "accent",
  size = "md",
  className = "",
}: ExploreDemoButtonProps) {
  const [submitting, setSubmitting] = useState(false);

  return (
    <form
      action="/api/demo/enter"
      method="POST"
      onSubmit={() => setSubmitting(true)}
      className="inline-flex"
    >
      <Button
        type="submit"
        variant={variant}
        size={size}
        isLoading={submitting}
        className={className}
      >
        {!submitting ? (
          <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
        ) : null}
        <span>{submitting ? "Opening Demo..." : label}</span>
      </Button>
    </form>
  );
}
