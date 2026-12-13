import type { ReactNode } from "react";

/**
 * Supports seamless Light (default) and Dark mode theming across public
 * storefront, booking scheduler, confirmation receipt, and guest manage pages.
 */
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      {children}
    </div>
  );
}
