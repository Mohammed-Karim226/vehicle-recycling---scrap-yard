"use client";

import { ArrowRight, CarFront } from "lucide-react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { useState, useEffect } from "react";
import type { VehicleYard } from "@prisma/client";
import { getAllVehicleYards } from "@/lib/actions/vehicleYardActions";
import { formatDateTime } from "@/lib/formatDateTime";
import VehicleCardSkeleton from "./VehicleCardSkeleton";
import VehiclePhoto from "./VehiclePhoto";
import VehicleStockBadge from "./VehicleStockBadge";

type ArrivalsState =
  | { status: "loading" }
  | { status: "loaded"; vehicles: VehicleYard[] }
  | { status: "error" };

const RecentArrivals = ({ setCurrentTab }: { setCurrentTab: (tab: string) => void }) => {
  const [arrivals, setArrivals] = useState<ArrivalsState>({ status: "loading" });

  useEffect(() => {
    let active = true;
    async function fetchVehicles() {
      try {
        const vehicles = await getAllVehicleYards();
        if (active) setArrivals({ status: "loaded", vehicles: vehicles.slice(0, 3) });
      } catch (e) {
        if (active) {
          console.error("Failed to fetch recent arrivals", e);
          setArrivals({ status: "error" });
        }
      }
    }
    void fetchVehicles();
    return () => { active = false; };
  }, []);

  return (
    <div className="min-w-0 space-y-6 pt-4">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <h2 className="min-w-0 text-left text-xl sm:text-2xl font-black text-white uppercase tracking-tight">
          RECENT ARRIVALS
        </h2>

        <Button
          onClick={() => setCurrentTab("parts")}
          className="min-h-11 w-full text-red-400 hover:text-red-350 text-xs font-mono font-bold uppercase flex items-center space-x-1.5 hover:underline cursor-pointer sm:w-auto"
        >
          <span>Browse All Spares</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div
        className="grid min-w-0 grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3"
        id="recent-arrivals-container"
      >
        {arrivals.status === "loading" && (
          <>
            <span role="status" className="sr-only">Loading recent arrivals</span>
            <VehicleCardSkeleton />
            <VehicleCardSkeleton />
            <VehicleCardSkeleton />
          </>
        )}
        {arrivals.status === "error" && (
          <p role="status" className="col-span-full rounded-2xl border border-white/5 bg-slate-950/45 p-8 text-center text-sm text-slate-400">
            Recent arrivals are temporarily unavailable.
          </p>
        )}
        {arrivals.status === "loaded" && arrivals.vehicles.length === 0 && (
          <div role="status" className="col-span-full flex min-h-44 flex-col items-center justify-center gap-3 rounded-2xl border border-white/5 bg-slate-950/45 p-6 text-center text-sm text-slate-400">
            <CarFront aria-hidden="true" className="size-7 text-slate-500" />
            <p>No recent arrivals yet.</p>
          </div>
        )}
        {arrivals.status === "loaded" && arrivals.vehicles.map((vehicle) => (
          <motion.div
            key={vehicle.id}
            whileHover={{ y: -4 }}
            className="min-w-0 bg-slate-950/45 backdrop-blur-md border border-white/5 hover:border-red-500/25 rounded-2xl overflow-hidden group transition-all text-left"
          >
            <div className="h-44 bg-slate-900 relative">
              <VehiclePhoto
                src={vehicle.image}
                alt={`${vehicle.make} ${vehicle.model}`}
                sizes="(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 100vw"
                className="object-cover group-hover:scale-102 transition-transform duration-300"
              />
              <VehicleStockBadge
                label={vehicle.status === "In_Yard" ? "New Stock" : vehicle.status}
                className="absolute top-3 left-3 z-10"
              />
            </div>
            <div className="break-words p-4 space-y-1.5 sm:p-5">
              <span className="text-[9px] text-slate-500 font-mono uppercase font-bold">
                {vehicle.make} {vehicle.model}
              </span>
              <h4 className="text-white font-black text-sm uppercase">
                {vehicle.color}
              </h4>
              <p className="text-[10px] text-slate-400 font-mono font-medium">
                Arrived: {formatDateTime(vehicle.arrivedDate, "UTC")}
              </p>
              <Button
                onClick={() => setCurrentTab("parts")}
                className="mt-2.5 h-auto min-h-11 w-full justify-start whitespace-normal border-t border-white/[0.03] px-0 py-3 text-left text-[10px] font-mono font-bold leading-relaxed tracking-widest uppercase text-red-400 hover:text-red-300 cursor-pointer"
              >
                Request parts from this car →
              </Button>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default RecentArrivals;
