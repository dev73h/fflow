import { cn } from "@/lib/utils";

const base =
  "w-full rounded-xl border border-neutral-800 bg-[#111111] px-3 text-sm text-neutral-100 placeholder:text-neutral-500 outline-none focus:border-[#84CC16]";

export function Input({ className, ...p }: React.ComponentProps<"input">) {
  return <input className={cn(base, "h-11", className)} {...p} />;
}

export function Textarea({ className, ...p }: React.ComponentProps<"textarea">) {
  return <textarea className={cn(base, "min-h-24 py-2.5 leading-relaxed", className)} {...p} />;
}

export function Select({ className, ...p }: React.ComponentProps<"select">) {
  return <select className={cn(base, "h-11", className)} {...p} />;
}

export function Label({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <span className="mb-1.5 block text-xs font-medium text-neutral-400">
      {children}
      {hint && <span className="ml-1 font-normal text-neutral-500">— {hint}</span>}
    </span>
  );
}
