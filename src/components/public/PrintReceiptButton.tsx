"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function PrintReceiptButton() {
  return (
    <Button
      variant="outline"
      onClick={() => window.print()}
      className="print:hidden"
    >
      <Printer className="h-4 w-4" aria-hidden="true" />
      <span>Print Receipt</span>
    </Button>
  );
}
