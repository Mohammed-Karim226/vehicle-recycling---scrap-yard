import { cn } from "@/lib/utils";
import type { VehicleYard } from "@/types/types";

type StockLabel = VehicleYard["status"] | "New Stock";

const stockColors: Record<StockLabel, string> = {
  "New Stock": "border-red-400/30 text-red-200",
  "In Yard": "border-emerald-400/30 text-emerald-200",
  Dismantled: "border-amber-400/30 text-amber-200",
  Scrapped: "border-slate-400/30 text-slate-200",
};

export default function VehicleStockBadge({ label, className }: { label: StockLabel; className?: string }) {
  return (
    <span className={cn(
      "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border bg-slate-950/95 px-2.5 py-1 font-sans text-xs font-semibold leading-4 shadow-sm shadow-black/30",
      stockColors[label],
      className,
    )}>
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
      {label}
    </span>
  );
}
