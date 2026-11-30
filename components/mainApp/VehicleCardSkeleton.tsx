export default function VehicleCardSkeleton() {
  return (
    <div aria-hidden="true" className="min-w-0 overflow-hidden rounded-2xl border border-white/5 bg-slate-950/45 motion-safe:animate-pulse">
      <div className="h-44 bg-slate-900" />
      <div className="space-y-3 p-4 sm:p-5">
        <div className="h-2 w-1/3 rounded bg-slate-800" />
        <div className="h-3 w-2/3 rounded bg-slate-800" />
        <div className="h-2 w-1/2 rounded bg-slate-800" />
      </div>
      <div className="mx-4 flex min-h-11 items-center border-t border-white/5 sm:mx-5">
        <div className="h-2 w-1/2 rounded bg-slate-800" />
      </div>
    </div>
  );
}
