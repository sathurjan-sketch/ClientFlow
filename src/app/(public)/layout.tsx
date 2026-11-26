import type { ReactNode } from "react";

/**
 * Forces public storefront and guest booking flows to consistently render in
 * light mode while leaving the provider's saved dashboard theme untouched.
 */
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="light min-h-screen bg-background text-foreground">
      {children}
    </div>
  );
}
