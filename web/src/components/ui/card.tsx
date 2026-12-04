import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("rounded-2xl border border-slate-800 bg-slate-900/60 p-4", className)}
      {...props}
    />
  );
}
