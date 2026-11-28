"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";

type NewServiceButtonProps = {
  label?: string;
  className?: string;
};

const NEW_SERVICE_HREF = "/dashboard/services/new";

export function NewServiceButton({
  label = "New Service",
  className,
}: NewServiceButtonProps) {
  const router = useRouter();
  const [isNavigating, startTransition] = useTransition();

  useEffect(() => {
    router.prefetch(NEW_SERVICE_HREF);
  }, [router]);

  function handleNavigate() {
    startTransition(() => {
      router.push(NEW_SERVICE_HREF);
    });
  }

  return (
    <Button
      type="button"
      variant="primary"
      size="sm"
      isLoading={isNavigating}
      onMouseEnter={() => router.prefetch(NEW_SERVICE_HREF)}
      onFocus={() => router.prefetch(NEW_SERVICE_HREF)}
      onClick={handleNavigate}
      className={className}
    >
      {!isNavigating ? <Plus className="h-4 w-4" aria-hidden="true" /> : null}
      <span>{isNavigating ? "Opening..." : label}</span>
    </Button>
  );
}
