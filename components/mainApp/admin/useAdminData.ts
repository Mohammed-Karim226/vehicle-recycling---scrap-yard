"use client";

import { useState, useCallback } from "react";
import type { VehicleYard, ScrapValuationResult, PartQuoteSubmitted, ScrapMetalPrice } from "@/types/types";
import type { VehicleYard as PrismaVehicleYard, PartRequest as PrismaPartRequest, VehicleStatus, ScrapQuoteStatus, PartRequestStatus, Prisma as PrismaTypes } from "@prisma/client";
import type { AdminScrapValuation } from "@/lib/actions/scrapValuationActions";
import type { SerializedScrapMetalPrice } from "@/lib/actions/scrapMetalPriceActions";
import { 
  createVehicleYard, 
  updateVehicleYard, 
  deleteVehicleYard 
} from "@/lib/actions/vehicleYardActions";
import { 
  updateScrapValuation,
  deleteScrapValuation
} from "@/lib/actions/scrapValuationActions";
import { 
  updatePartRequest,
  deletePartRequest
} from "@/lib/actions/partRequestActions";
import { 
  createScrapMetalPrice,
  updateScrapMetalPrice,
  deleteScrapMetalPrice
} from "@/lib/actions/scrapMetalPriceActions";
import { getAdminDashboardData } from "@/lib/actions/adminDashboardActions";

// Helper functions to convert Prisma types to app types
function convertVehicleYard(prismaVehicle: PrismaVehicleYard): VehicleYard {
  return {
    id: prismaVehicle.id,
    make: prismaVehicle.make,
    model: prismaVehicle.model,
    year: prismaVehicle.year,
    trim: prismaVehicle.trim,
    arrivedDate: prismaVehicle.arrivedDate.toISOString(),
    status: prismaVehicle.status.replace("_", " ") as VehicleYard["status"],
    image: prismaVehicle.image,
    color: prismaVehicle.color
  };
}

function compareYardVehicles(first: VehicleYard, second: VehicleYard): number {
  return second.arrivedDate.localeCompare(first.arrivedDate) || second.id.localeCompare(first.id);
}

function convertScrapValuation(prismaValuation: AdminScrapValuation): ScrapValuationResult {
  let mappedStatus = "Pending Inspection";
  if (prismaValuation.status === "Completed") {
    mappedStatus = "Collected";
  } else if (prismaValuation.status === "Rejected") {
    mappedStatus = "Cancelled";
  } else if (prismaValuation.status === "Pending") {
    mappedStatus = "Pending Inspection";
  }

  return {
    id: prismaValuation.id,
    registration: prismaValuation.registration,
    postcode: prismaValuation.postcode,
    vehicleName: prismaValuation.vehicleName,
    estimatedValue: Number(prismaValuation.estimatedValue),
    weightKg: Number(prismaValuation.weightKg),
    engineSize: prismaValuation.engineSize,
    fuelType: prismaValuation.fuelType,
    status: mappedStatus,
    notes: prismaValuation.notes ?? undefined
  };
}

function convertPartRequest(prismaRequest: PrismaPartRequest): PartQuoteSubmitted {
  return {
    requestId: prismaRequest.id,
    vehicleId: prismaRequest.vehicleId ?? undefined,
    vehicleName: prismaRequest.vehicleName,
    partsNeeded: prismaRequest.partsNeeded,
    name: prismaRequest.name,
    phone: prismaRequest.phone,
    status: prismaRequest.status.replace("_", " ") as PartQuoteSubmitted["status"],
    notes: prismaRequest.notes ?? undefined
  };
}

function convertScrapMetalPrice(prismaPrice: SerializedScrapMetalPrice): ScrapMetalPrice {
  return {
    id: prismaPrice.id,
    category: prismaPrice.category,
    pricePerKgMin: Number(prismaPrice.pricePerKgMin),
    pricePerKgMax: Number(prismaPrice.pricePerKgMax),
    trend: prismaPrice.trend,
    createdAt: prismaPrice.createdAt.toISOString(),
    updatedAt: prismaPrice.updatedAt.toISOString(),
  };
}

// Convert app status to Prisma status
function appToPrismaVehicleStatus(status: string): VehicleStatus {
  return status.replace(" ", "_") as VehicleStatus;
}

function appToPrismaPartRequestStatus(status: string): PartRequestStatus {
  return status.replace(" ", "_") as PartRequestStatus;
}

function appToPrismaScrapQuoteStatus(status: string): ScrapQuoteStatus {
  switch (status) {
    case "Pending Inspection":
      return "Pending";
    case "Collected":
      return "Completed";
    case "Cancelled":
      return "Rejected";
    default:
      return "Pending";
  }
}

// ────────────────────────────────────────────────────────────
// Vehicle form fields
// ────────────────────────────────────────────────────────────
export interface VehicleFormData {
  make: string;
  model: string;
  year: number;
  trim: string;
  arrivedDate: string;
  status: VehicleYard["status"];
  color: string;
  image: string;
}

export interface NewPriceFormData {
  category: string;
  pricePerKgMin: number;
  pricePerKgMax: number;
  trend: "Rising" | "Stable" | "Falling";
}

const today = new Date();
const currentYear = today.getFullYear();
const currentMonth = String(today.getMonth() + 1).padStart(2, "0");
const currentDay = String(today.getDate()).padStart(2, "0");

export const INITIAL_VEHICLE_FORM: VehicleFormData = {
  make: "",
  model: "",
  year: currentYear,
  trim: "",
  arrivedDate: `${currentYear}-${currentMonth}-${currentDay}`,
  status: "In Yard",
  color: "",
  image: "",
};

export const INITIAL_PRICE_FORM: NewPriceFormData = {
  category: "",
  pricePerKgMin: 0,
  pricePerKgMax: 0,
  trend: "Stable"
};

// ────────────────────────────────────────────────────────────
// Hook return type
// ────────────────────────────────────────────────────────────
export interface UseAdminDataReturn {
  // Data
  vehicles: VehicleYard[];
  scrapQuotes: ScrapValuationResult[];
  partRequests: PartQuoteSubmitted[];
  scrapMetalPrices: ScrapMetalPrice[];

  // State
  loading: boolean;
  actionLoading: string | null;
  error: string | null;

  // Actions
  fetchAllData: () => Promise<void>;
  handleUpdateScrapStatus: (quoteId: string, status: string, notes: string, estimatedValue?: number) => Promise<void>;
  handleUpdatePartStatus: (requestId: string, status: string, notes: string) => Promise<void>;
  handleUpdateYardStatus: (vehicleId: string, status: string) => Promise<void>;
  handleUpdateYardVehicle: (vehicleId: string, formData: Partial<VehicleFormData>) => Promise<boolean>;
  handleDeleteYardVehicle: (vehicleId: string) => Promise<boolean>;
  handleDeleteScrapQuote: (quoteId: string) => Promise<boolean>;
  handleDeletePartRequest: (requestId: string) => Promise<boolean>;
  handleAddYardVehicle: (formData: VehicleFormData) => Promise<boolean>;
  handleAddPrice: (formData: NewPriceFormData) => Promise<boolean>;
  handleUpdatePrice: (id: string, formData: Partial<NewPriceFormData>) => Promise<boolean>;
  handleDeletePrice: (id: string) => Promise<boolean>;
  clearError: () => void;
}

// ────────────────────────────────────────────────────────────
// Hook
// ────────────────────────────────────────────────────────────
export function useAdminData(onRefreshTrigger?: () => void): UseAdminDataReturn {
  const [vehicles, setVehicles] = useState<VehicleYard[]>([]);
  const [scrapQuotes, setScrapQuotes] = useState<ScrapValuationResult[]>([]);
  const [partRequests, setPartRequests] = useState<PartQuoteSubmitted[]>([]);
  const [scrapMetalPrices, setScrapMetalPrices] = useState<ScrapMetalPrice[]>([]);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const {
        vehicles: prismaVehicles,
        scrapValuations: prismaValuations,
        partRequests: prismaRequests,
        scrapMetalPrices: prismaPrices,
      } = await getAdminDashboardData();

      setVehicles(prismaVehicles.map(convertVehicleYard));
      setScrapQuotes(prismaValuations.map(convertScrapValuation));
      setPartRequests(prismaRequests.map(convertPartRequest));
      setScrapMetalPrices(prismaPrices.map(convertScrapMetalPrice));
    } catch (e: unknown) {
      console.error("Failed to sync dashboard:", e);
      setError("Failed to load data.");
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Scrap status update ──
  const handleUpdateScrapStatus = useCallback(
    async (quoteId: string, status: string, notes: string, estimatedValue?: number) => {
      setActionLoading(quoteId);
      try {
        const prismaStatus = appToPrismaScrapQuoteStatus(status);
        const updateData: PrismaTypes.ScrapValuationUpdateInput = { status: prismaStatus, notes };
        if (estimatedValue !== undefined) {
          updateData.estimatedValue = estimatedValue;
        }
        const updatedValuation = await updateScrapValuation(quoteId, updateData);
        setScrapQuotes((prev) =>
          prev.map((q) => (q.id === quoteId ? convertScrapValuation(updatedValuation) : q))
        );
        onRefreshTrigger?.();
      } catch {
        setError("Failed to update scrap quote.");
      } finally {
        setActionLoading(null);
      }
    },
    [onRefreshTrigger]
  );

  // ── Part status update ──
  const handleUpdatePartStatus = useCallback(
    async (requestId: string, status: string, notes: string) => {
      setActionLoading(requestId);
      try {
        const prismaStatus = appToPrismaPartRequestStatus(status);
        const updatedRequest = await updatePartRequest(requestId, { status: prismaStatus, notes });
        setPartRequests((prev) =>
          prev.map((p) => (p.requestId === requestId ? convertPartRequest(updatedRequest) : p))
        );
        onRefreshTrigger?.();
      } catch {
        setError("Failed to update part request status.");
      } finally {
        setActionLoading(null);
      }
    },
    [onRefreshTrigger]
  );

  const handleUpdateYardVehicle = useCallback(
    async (vehicleId: string, formData: Partial<VehicleFormData>): Promise<boolean> => {
      if (Object.keys(formData).length === 0) return true;

      setActionLoading(vehicleId);
      setError(null);
      try {
        const { status, ...details } = formData;
        const updatedVehicle = await updateVehicleYard(vehicleId, {
          ...details,
          ...(status === undefined ? {} : { status: appToPrismaVehicleStatus(status) }),
        });
        const vehicle = convertVehicleYard(updatedVehicle);
        setVehicles((prev) =>
          prev.map((v) => (v.id === vehicleId ? vehicle : v)).sort(compareYardVehicles)
        );
        onRefreshTrigger?.();
        return true;
      } catch {
        setError("Failed to update vehicle.");
        return false;
      } finally {
        setActionLoading((current) => (current === vehicleId ? null : current));
      }
    },
    [onRefreshTrigger]
  );

  const handleUpdateYardStatus = useCallback(
    async (vehicleId: string, status: string) => {
      await handleUpdateYardVehicle(vehicleId, { status: status as VehicleYard["status"] });
    },
    [handleUpdateYardVehicle]
  );

  // ── Delete yard vehicle ──
  const handleDeleteYardVehicle = useCallback(
    async (vehicleId: string): Promise<boolean> => {
      setActionLoading(`del-${vehicleId}`);
      try {
        await deleteVehicleYard(vehicleId);
        setVehicles((prev) => prev.filter((v) => v.id !== vehicleId));
        onRefreshTrigger?.();
        return true;
      } catch {
        setError("Failed to delete vehicle.");
        return false;
      } finally {
        setActionLoading(null);
      }
    },
    [onRefreshTrigger]
  );

  // ── Add yard vehicle ──
  const handleAddYardVehicle = useCallback(
    async (formData: VehicleFormData): Promise<boolean> => {
      setActionLoading("add-vehicle");
      try {
        const { status, ...details } = formData;
        const added = await createVehicleYard({
          ...details,
          status: appToPrismaVehicleStatus(status),
        });
        setVehicles((prev) => [...prev, convertVehicleYard(added)].sort(compareYardVehicles));
        onRefreshTrigger?.();
        return true;
      } catch {
        setError("Failed to add vehicle.");
        return false;
      } finally {
        setActionLoading(null);
      }
    },
    [onRefreshTrigger]
  );

  // ── Delete scrap quote ──
  const handleDeleteScrapQuote = useCallback(
    async (quoteId: string): Promise<boolean> => {
      setActionLoading(`del-scrap-${quoteId}`);
      try {
        await deleteScrapValuation(quoteId);
        setScrapQuotes((prev) => prev.filter((q) => q.id !== quoteId));
        onRefreshTrigger?.();
        return true;
      } catch {
        setError("Failed to delete scrap quote.");
        return false;
      } finally {
        setActionLoading(null);
      }
    },
    [onRefreshTrigger]
  );

  // ── Delete part request ──
  const handleDeletePartRequest = useCallback(
    async (requestId: string): Promise<boolean> => {
      setActionLoading(`del-part-${requestId}`);
      try {
        await deletePartRequest(requestId);
        setPartRequests((prev) => prev.filter((p) => p.requestId !== requestId));
        onRefreshTrigger?.();
        return true;
      } catch {
        setError("Failed to delete part request.");
        return false;
      } finally {
        setActionLoading(null);
      }
    },
    [onRefreshTrigger]
  );

  // ── Add price ──
  const handleAddPrice = useCallback(
    async (formData: NewPriceFormData): Promise<boolean> => {
      setActionLoading("add-price");
      try {
        const added = await createScrapMetalPrice(formData);
        setScrapMetalPrices((prev) => [convertScrapMetalPrice(added), ...prev]);
        onRefreshTrigger?.();
        return true;
      } catch {
        setError("Failed to add price.");
        return false;
      } finally {
        setActionLoading(null);
      }
    },
    [onRefreshTrigger]
  );

  // ── Update price ──
  const handleUpdatePrice = useCallback(
    async (id: string, formData: Partial<NewPriceFormData>): Promise<boolean> => {
      setActionLoading(`update-price-${id}`);
      try {
        const updated = await updateScrapMetalPrice(id, formData);
        setScrapMetalPrices((prev) =>
          prev.map((p) => (p.id === id ? convertScrapMetalPrice(updated) : p))
        );
        onRefreshTrigger?.();
        return true;
      } catch {
        setError("Failed to update price.");
        return false;
      } finally {
        setActionLoading(null);
      }
    },
    [onRefreshTrigger]
  );

  // ── Delete price ──
  const handleDeletePrice = useCallback(
    async (id: string): Promise<boolean> => {
      setActionLoading(`del-price-${id}`);
      try {
        await deleteScrapMetalPrice(id);
        setScrapMetalPrices((prev) => prev.filter((p) => p.id !== id));
        onRefreshTrigger?.();
        return true;
      } catch {
        setError("Failed to delete price.");
        return false;
      } finally {
        setActionLoading(null);
      }
    },
    [onRefreshTrigger]
  );

  return {
    vehicles,
    scrapQuotes,
    partRequests,
    scrapMetalPrices,
    loading,
    actionLoading,
    error,
    fetchAllData,
    handleUpdateScrapStatus,
    handleUpdatePartStatus,
    handleUpdateYardStatus,
    handleUpdateYardVehicle,
    handleDeleteYardVehicle,
    handleDeleteScrapQuote,
    handleDeletePartRequest,
    handleAddYardVehicle,
    handleAddPrice,
    handleUpdatePrice,
    handleDeletePrice,
    clearError,
  };
}
