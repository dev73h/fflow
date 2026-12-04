import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("rounded-2xl border border-neutral-800 bg-[#1a1a1a] p-4", className)}
      {...props}
    />
  );
}
