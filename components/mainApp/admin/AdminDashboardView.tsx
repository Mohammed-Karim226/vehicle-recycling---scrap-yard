"use client";

import { useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import { RefreshCw, AlertCircle, X } from "lucide-react";

// ── Hooks ──
import { useAdminAuth } from "./useAdminAuth";
import { useAdminData } from "./useAdminData";

// ── Sub-components ──
import AdminLoginGate from "./AdminLoginGate";
import AdminOverviewPanel from "./AdminOverviewPanel";
import AdminScrapPanel from "./AdminScrapPanel";
import AdminPartsPanel from "./AdminPartsPanel";
import AdminYardPanel from "./AdminYardPanel";
import AdminPricesPanel from "./AdminPricesPanel";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// ────────────────────────────────────────────────────────────
// Tab definitions
// ────────────────────────────────────────────────────────────
const TABS: { id: string; label: string; count?: true }[] = [
  { id: "overview", label: "Overview Metrics" },
  { id: "scrap", label: "Scrap & Valuations", count: true },
  { id: "parts", label: "Spare Request Queue", count: true },
  { id: "yard", label: "Manage Yard Vehicles", count: true },
  { id: "prices", label: "Manage Metal Prices" },
];

// ────────────────────────────────────────────────────────────
// Props
// ────────────────────────────────────────────────────────────
interface AdminDashboardViewProps {
  onRefreshTrigger?: () => void;
}

// ────────────────────────────────────────────────────────────
// Component
// ────────────────────────────────────────────────────────────
export default function AdminDashboardView({ onRefreshTrigger }: AdminDashboardViewProps) {
  const auth = useAdminAuth();
  const data = useAdminData(onRefreshTrigger);
  const [activeSubTab, setActiveSubTab] = useState<string>("overview");

  // Fetch data when admin authenticates
  useEffect(() => {
    if (auth.isAdmin) {
      data.fetchAllData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.isAdmin]);

  const handleTabChange = useCallback((tabId: string) => {
    setActiveSubTab(tabId);
  }, []);

  // Count resolver for tab badges
  const getTabCount = useCallback(
    (tabId: string): number | null => {
      switch (tabId) {
        case "scrap":
          return data.scrapQuotes.length;
        case "parts":
          return data.partRequests.length;
        case "yard":
          return data.vehicles.length;
        default:
          return null;
      }
    },
    [data.scrapQuotes.length, data.partRequests.length, data.vehicles.length]
  );

  // ── Auth Gate ──
  if (!auth.isAdmin) {
    return (
      <AdminLoginGate
        loginError={auth.loginError}
        isLocked={auth.isLocked}
        cooldownRemaining={auth.cooldownRemaining}
        onLogin={auth.handleLogin}
      />
    );
  }

  // ── Authenticated Dashboard ──
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="@container space-y-8"
      id="admin-active-dashboard"
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <span className="text-[9px] text-red-500 font-mono uppercase font-black tracking-widest flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            Real-Time Cloud Connected Database Active
          </span>
          <h2
            id="admin-dashboard-title"
            className="text-2xl sm:text-3xl font-black text-white tracking-tight uppercase"
          >
            CONTROL CENTER PANEL
          </h2>
          <p className="text-slate-400 text-xs sm:text-sm font-sans">
            Manage customer quotes, live parts requests, and actual breaker yard
            stock in a single compliant dashboard.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <Button
            id="admin-sync-btn"
            onClick={data.fetchAllData}
            disabled={data.loading}
            className="flex items-center space-x-2 bg-slate-900 hover:bg-slate-800 text-[10px] font-mono font-bold text-white px-3.5 py-2 rounded-xl border border-white/5 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3 w-3 ${data.loading ? "animate-spin text-red-400" : ""}`}
            />
            <span>Sync DB</span>
          </Button>
          <Button
            id="admin-logout-btn"
            onClick={auth.handleLogout}
            className="bg-slate-900 hover:bg-red-950/20 text-slate-400 hover:text-red-400 text-[10px] font-mono font-bold px-3.5 py-2 rounded-xl border border-white/5 transition-all cursor-pointer"
          >
            Lock Terminal
          </Button>
        </div>
      </div>

      {/* Error banner */}
      {data.error && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between bg-red-950/40 border border-red-900/30 rounded-xl px-4 py-3"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-red-400 shrink-0" />
            <span className="text-xs text-red-300 font-mono">{data.error}</span>
          </div>
          <Button
            onClick={data.clearError}
            className="text-red-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        </motion.div>
      )}

      {/* Tab navigation */}
      <div
        role="group"
        aria-labelledby="admin-dashboard-title"
        className="flex flex-wrap gap-1.5 rounded-2xl border border-white/5 bg-slate-950/50 p-1.5"
      >
        {TABS.map((tab) => {
          const count = tab.count ? getTabCount(tab.id) : null;
          const isActive = activeSubTab === tab.id;

          return (
            <Button
              key={tab.id}
              id={`admin-tab-${tab.id}`}
              type="button"
              variant="ghost"
              aria-pressed={isActive}
              onClick={() => handleTabChange(tab.id)}
              className={cn(
                "h-auto min-h-11 min-w-0 grow basis-full cursor-pointer rounded-xl px-2 py-2.5 text-center font-mono text-xs leading-tight font-bold tracking-wide whitespace-normal uppercase transition-colors hover:bg-white/5 hover:text-white focus-visible:border-red-400 focus-visible:ring-red-400/60",
                "@2xs:basis-2/5 @lg:basis-[30%] @4xl:basis-0",
                isActive
                  ? "bg-gradient-to-r from-red-600 to-pink-600 text-white shadow-lg"
                  : "text-slate-400"
              )}
            >
              <span className="min-w-0 wrap-anywhere">
                {tab.label}
                {count !== null && (
                  <>
                    {" "}
                    <span
                      className={cn(
                        "inline-block rounded-full px-1.5 py-1 align-middle text-[9px] leading-none font-black whitespace-nowrap tabular-nums",
                        isActive
                          ? "bg-white text-slate-950"
                          : "bg-white/10 text-slate-300"
                      )}
                    >
                      {count}
                    </span>
                  </>
                )}
              </span>
            </Button>
          );
        })}
      </div>

      {/* Content */}
      {data.loading ? (
        <div className="p-20 bg-slate-950/45 border border-white/5 rounded-2xl text-center space-y-4">
          <RefreshCw className="h-8 w-8 animate-spin text-red-500 mx-auto" />
          <p className="text-slate-400 text-xs font-mono">
            Syncing securely with Firestore...
          </p>
        </div>
      ) : (
        <AnimatePresence mode="wait">
          {activeSubTab === "overview" && (
            <motion.div
              key="overview-module"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              <AdminOverviewPanel
                vehicles={data.vehicles}
                scrapQuotes={data.scrapQuotes}
                partRequests={data.partRequests}
              />
            </motion.div>
          )}

          {activeSubTab === "scrap" && (
            <motion.div
              key="scrap-module"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              <AdminScrapPanel
                scrapQuotes={data.scrapQuotes}
                actionLoading={data.actionLoading}
                onUpdateStatus={data.handleUpdateScrapStatus}
                onDelete={data.handleDeleteScrapQuote}
              />
            </motion.div>
          )}

          {activeSubTab === "parts" && (
            <motion.div
              key="parts-module"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              <AdminPartsPanel
                partRequests={data.partRequests}
                actionLoading={data.actionLoading}
                onUpdateStatus={data.handleUpdatePartStatus}
                onDelete={data.handleDeletePartRequest}
              />
            </motion.div>
          )}

          {activeSubTab === "yard" && (
            <motion.div
              key="yard-module"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              <AdminYardPanel
                vehicles={data.vehicles}
                actionLoading={data.actionLoading}
                onUpdateStatus={data.handleUpdateYardStatus}
                onUpdate={data.handleUpdateYardVehicle}
                onDelete={data.handleDeleteYardVehicle}
                onAdd={data.handleAddYardVehicle}
              />
            </motion.div>
          )}
          {activeSubTab === "prices" && (
            <motion.div
              key="prices-module"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              <AdminPricesPanel
                scrapMetalPrices={data.scrapMetalPrices}
                actionLoading={data.actionLoading}
                onAdd={data.handleAddPrice}
                onUpdate={data.handleUpdatePrice}
                onDelete={data.handleDeletePrice}
              />
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </motion.div>
  );
}
