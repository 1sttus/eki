"use client";
import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

export function Submit({ children, busy, className = "btn", ...rest }: { children: ReactNode; busy: string; className?: string; name?: string; value?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} {...rest}>
      {pending ? busy : children}
    </button>
  );
}
