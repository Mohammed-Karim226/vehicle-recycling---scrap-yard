"use client";

import { memo, useCallback, useMemo, useState, type ChangeEvent } from "react";
import { motion } from "motion/react";
import { Pencil, Search, Trash2 } from "lucide-react";
import type { VehicleYard } from "@/types/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import VehiclePhoto from "../VehiclePhoto";
import YardVehicleForm, { yardStatuses } from "./YardVehicleForm";
import type { VehicleFormData } from "./useAdminData";

// ────────────────────────────────────────────────────────────
// Props
// ────────────────────────────────────────────────────────────
interface AdminYardPanelProps {
  vehicles: VehicleYard[];
  actionLoading: string | null;
  onUpdateStatus: (vehicleId: string, status: string) => Promise<void>;
  onUpdate: (vehicleId: string, changes: Partial<VehicleFormData>) => Promise<boolean>;
  onDelete: (vehicleId: string) => Promise<boolean>;
  onAdd: (formData: VehicleFormData) => Promise<boolean>;
}

// ────────────────────────────────────────────────────────────
// Vehicle Card (memoized)
// ────────────────────────────────────────────────────────────
interface VehicleCardProps {
  vehicle: VehicleYard;
  busy: boolean;
  onStatusChange: (vehicleId: string, status: string) => Promise<void>;
  onUpdate: AdminYardPanelProps["onUpdate"];
  onDelete: (vehicleId: string) => void;
}

const VehicleCard = memo(function VehicleCard({
  vehicle,
  busy,
  onStatusChange,
  onUpdate,
  onDelete,
}: VehicleCardProps) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const name = `${vehicle.make} ${vehicle.model}`;

  const handleStatusChange = useCallback(
    (value: string) => {
      onStatusChange(vehicle.id, value);
    },
    [vehicle.id, onStatusChange]
  );

  const handleDelete = useCallback(() => {
    onDelete(vehicle.id);
  }, [vehicle.id, onDelete]);

  return (
    <motion.div
      className="bg-slate-900/40 border border-white/5 rounded-xl overflow-hidden flex flex-col justify-between"
      whileHover={{ y: -2 }}
    >
      <div className="flex gap-4 p-4">
        <div className="relative h-16 w-20 overflow-hidden rounded-lg border border-white/10 shrink-0">
          <VehiclePhoto src={vehicle.image} alt={name} sizes="80px" className="object-cover" />
        </div>
        <div className="min-w-0 space-y-1.5 text-left wrap-anywhere">
          <span className="text-[8px] text-red-500 font-mono uppercase bg-red-950/50 px-2 py-0.5 rounded border border-red-900/30 font-bold">
            ID: {vehicle.id}
          </span>
          <h4 className="text-xs font-black text-white">
            {name}
          </h4>
          <p className="text-[10px] text-slate-400 font-mono leading-none">
            {vehicle.trim}
          </p>
          <p className="text-[9px] text-slate-500 font-mono leading-none">
            Color: {vehicle.color} • ({vehicle.year})
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/5 bg-black/20 px-4 py-3">
        <Select value={vehicle.status} onValueChange={handleStatusChange} disabled={busy}>
          <SelectTrigger aria-label={`Status for ${name}`} className="max-w-full rounded-lg border-white/10 bg-slate-950 text-xs text-slate-300">
            <SelectValue placeholder="Select Status" />
          </SelectTrigger>
          <SelectContent className="border border-white/10 bg-slate-950 text-slate-300 shadow-xl">
            {yardStatuses.map((status) => <SelectItem key={status} value={status}>{status}</SelectItem>)}
          </SelectContent>
        </Select>

        <div className="ml-auto flex items-center gap-2">
          <Dialog open={editing} onOpenChange={(open) => { if (!saving) setEditing(open); }}>
            <DialogTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                aria-label={`Edit ${name}`}
                disabled={busy}
                className="h-11 rounded-lg border-white/10 bg-slate-900 text-slate-200 hover:bg-slate-800 hover:text-white"
              >
                <Pencil size={14} />
                Edit
              </Button>
            </DialogTrigger>
            {editing && (
              <DialogContent showCloseButton={!saving} className="max-w-lg border border-white/10 bg-slate-950 text-slate-100">
                <DialogHeader className="pr-10">
                  <DialogTitle className="text-lg text-white">Edit Vehicle</DialogTitle>
                  <DialogDescription className="wrap-anywhere text-slate-400">{name}</DialogDescription>
                </DialogHeader>
                <YardVehicleForm
                  vehicle={vehicle}
                  busy={busy}
                  onSavingChange={setSaving}
                  onCancel={() => setEditing(false)}
                  onSave={async (changes) => {
                    const updated = await onUpdate(vehicle.id, changes);
                    if (updated) setEditing(false);
                    return updated;
                  }}
                />
              </DialogContent>
            )}
          </Dialog>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Delete ${name}`}
            onClick={handleDelete}
            disabled={busy}
            className="size-11 rounded-lg border-red-900/40 bg-red-950/20 text-red-400 hover:bg-red-900 hover:text-white"
          >
            <Trash2 />
          </Button>
        </div>
      </div>
    </motion.div>
  );
});

// ────────────────────────────────────────────────────────────
// Main Panel
// ────────────────────────────────────────────────────────────
function AdminYardPanelInner({
  vehicles,
  actionLoading,
  onUpdateStatus,
  onUpdate,
  onDelete,
  onAdd,
}: AdminYardPanelProps) {
  const [searchTerm, setSearchTerm] = useState("");

  const handleSearchChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value),
    []
  );

  const handleDeleteWithConfirm = useCallback(
    (vehicleId: string) => {
      if (!confirm("Are you sure you want to retire this vehicle from physical inventory?")) return;
      onDelete(vehicleId);
    },
    [onDelete]
  );

  const filteredVehicles = useMemo(() => {
    if (!searchTerm.trim()) return vehicles;
    const term = searchTerm.toLowerCase();
    return vehicles.filter((v) =>
      `${v.make} ${v.model} ${v.color} ${v.trim}`.toLowerCase().includes(term)
    );
  }, [vehicles, searchTerm]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 text-left">
      {/* Add vehicle form */}
      <div className="h-fit min-w-0 space-y-5 rounded-2xl border border-white/5 bg-slate-950/45 p-4 sm:p-6">
        <h3 className="border-l-2 border-red-500 pl-3 text-sm font-black uppercase tracking-widest text-white">
          Register Donor Vehicle
        </h3>
        <YardVehicleForm busy={actionLoading !== null} onSave={onAdd} />
      </div>

      {/* Vehicle list */}
      <div className="min-w-0 space-y-4 lg:col-span-2">
        <div className="relative">
          <Search className="absolute left-4 top-3 h-3.5 w-3.5 text-slate-500" />
          <input
            id="admin-yard-search"
            type="text"
            value={searchTerm}
            onChange={handleSearchChange}
            placeholder="Quick search yard stocks by keyword..."
            className="w-full bg-slate-950/50 border border-white/5 rounded-xl pl-11 pr-4 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none font-mono"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {filteredVehicles.length > 0 ? (
            filteredVehicles.map((v) => (
              <VehicleCard
                key={v.id}
                vehicle={v}
                busy={actionLoading !== null}
                onStatusChange={onUpdateStatus}
                onUpdate={onUpdate}
                onDelete={handleDeleteWithConfirm}
              />
            ))
          ) : (
            <div className="col-span-full p-12 border border-white/5 bg-slate-950/20 text-center rounded-2xl text-slate-500 font-mono text-xs">
              No matching vehicles in physical stock.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const AdminYardPanel = memo(AdminYardPanelInner);
export default AdminYardPanel;
