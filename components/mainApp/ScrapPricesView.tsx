"use client";

import { useEffect, useState, type FormEvent } from "react";
import { motion, type Variants } from "motion/react";

import { TrendingUp, TrendingDown, RefreshCw, Send } from "lucide-react";
import { getAllScrapMetalPrices, type SerializedScrapMetalPrice } from "@/lib/actions/scrapMetalPriceActions";
import { buildWhatsAppLink } from "@/lib/whatsapp";

type PricesResult =
  | { status: "ready"; prices: SerializedScrapMetalPrice[] }
  | { status: "error" };

const whatsappRecipient = process.env.NEXT_PUBLIC_RECIPIENT_WHATSAPP?.trim();

export default function ScrapPricesView() {
  const [result, setResult] = useState<PricesResult | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [serialNumber, setSerialNumber] = useState("");
  const loading = result === null;
  const prices = result?.status === "ready" ? result.prices : [];

  useEffect(() => {
    let ignore = false;

    async function fetchPrices() {
      try {
        const prices = await getAllScrapMetalPrices();
        if (!ignore) setResult({ status: "ready", prices });
      } catch (error) {
        if (ignore) return;

        console.error("Failed to fetch prices", error);
        setResult({ status: "error" });
      }
    }

    void fetchPrices();
    return () => {
      ignore = true;
    };
  }, [refreshKey]);

  function refreshPrices() {
    setResult(null);
    setRefreshKey((previous) => previous + 1);
  }

  function openWhatsApp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = serialNumber.trim();
    if (!whatsappRecipient || !code) return;

    window.location.assign(buildWhatsAppLink({
      recipientPhone: whatsappRecipient,
      message: `Hello, could I get a quote for a catalytic converter with this serial or part code? ${code}`,
    }));
  }

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.05,
      },
    },
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 15 },
    show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 260, damping: 24 } },
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="min-w-0 space-y-8 break-words sm:space-y-12"
      id="scrap-prices-tab-view"
    >
      {/* Intro Ticker Banner */}
      <motion.div
        variants={itemVariants}
        className="relative p-[1px] bg-gradient-to-r from-red-500/10 via-pink-500/10 to-amber-500/10 rounded-2xl overflow-hidden shadow-2xl"
      >
        <div className="bg-slate-950/70 backdrop-blur-3xl p-4 sm:p-8 rounded-[15px] relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="min-w-0 space-y-2">
            <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight uppercase">
              Scrap Metal Rates
            </h2>
            <p className="text-slate-400 text-xs sm:text-sm max-w-2xl leading-relaxed">
              Global spot prices dictate daily scrap metal valuations. Drive up to our Peterborough scales on Oxney Road for immediate high-accuracy weigh-ins.
            </p>
          </div>

          <button
            type="button"
            onClick={refreshPrices}
            disabled={loading}
            aria-busy={loading}
            className="flex min-h-11 w-full shrink-0 items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 active:scale-95 text-[10px] text-white uppercase tracking-widest font-mono font-bold px-4 py-3.5 rounded-xl border border-white/5 transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 md:w-auto"
          >
            <RefreshCw aria-hidden="true" className={`h-3.5 w-3.5 text-red-400 ${loading ? "motion-safe:animate-spin" : ""}`} />
            <span>{loading ? "Loading prices…" : "Refresh prices"}</span>
          </button>
        </div>
      </motion.div>

      {/* Grid containing Scrap rates table & Catalytic converter */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* Price Table Card - Premium dynamic table */}
        <motion.div
          variants={itemVariants}
          className="min-w-0 lg:col-span-2 bg-slate-950/45 backdrop-blur-md border border-white/5 rounded-2xl shadow-xl p-4 space-y-6 sm:p-6"
        >
          <h3 id="non-ferrous-metals-index" className="text-xs font-bold text-white uppercase tracking-widest font-mono border-l-2 border-red-500 pl-3">
            Non-Ferrous Metals Index
          </h3>

          {loading && <p role="status" className="sr-only">Loading scrap metal prices</p>}
          <table aria-labelledby="non-ferrous-metals-index" aria-busy={loading} className="w-full table-fixed border-collapse text-left text-xs sm:table-auto sm:text-sm">
            <thead>
              <tr className="border-b border-white/5 font-mono text-[10px] uppercase tracking-wider text-slate-500">
                <th scope="col" className="w-[35%] wrap-anywhere py-3.5 pr-2 sm:w-auto sm:pr-4">Category</th>
                <th scope="col" className="w-[38%] wrap-anywhere py-3.5 pl-1 text-right sm:w-auto sm:px-4">Estimated Price (per kg)</th>
                <th scope="col" className="w-[27%] wrap-anywhere py-3.5 pl-1 text-right sm:w-auto sm:pl-0">Trend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.02]">
              {loading && [1, 2, 3].map((row) => (
                <tr key={row} aria-hidden="true" className="motion-safe:animate-pulse">
                  <td className="py-4 pr-2 sm:pr-4">
                    <div className="h-3 w-4/5 max-w-36 rounded bg-slate-800" />
                  </td>
                  <td className="py-4 pl-1 sm:px-4">
                    <div className="ml-auto h-3 w-4/5 max-w-24 rounded bg-slate-800" />
                  </td>
                  <td className="py-4 pl-1 sm:pl-0">
                    <div className="ml-auto h-5 w-4/5 max-w-16 rounded-md bg-slate-800" />
                  </td>
                </tr>
              ))}
              {!loading && prices.length === 0 && (
                <tr>
                  <td colSpan={3} className="py-8 text-center text-slate-400">
                    <p role="status">
                      {result.status === "error"
                        ? "Could not load scrap metal prices. Use Refresh prices to try again."
                        : "No scrap metal prices have been published yet."}
                    </p>
                  </td>
                </tr>
              )}
              {prices.map((item) => (
                <tr key={item.id} className="group transition-all hover:bg-white/[0.01]">
                  <td className="wrap-anywhere py-4 pr-2 font-bold uppercase tracking-wide text-white transition-colors group-hover:text-red-400 sm:pr-4">
                    {item.category}
                  </td>
                  <td className="wrap-anywhere py-4 pl-1 text-right font-mono font-black text-slate-200 sm:px-4">
                    £{item.pricePerKgMin.toFixed(2)} - £{item.pricePerKgMax.toFixed(2)}
                  </td>
                  <td className="py-4 pl-1 text-right sm:pl-0">
                    {item.trend === "Rising" && (
                      <span className="inline-flex max-w-full items-center gap-0.5 rounded-md border border-emerald-900/30 bg-emerald-950/50 px-1.5 py-1 align-middle font-mono text-[9px] font-bold text-emerald-400 sm:gap-1 sm:px-2.5">
                        <TrendingUp aria-hidden="true" className="size-3 shrink-0 sm:size-3.5" />
                        <span className="wrap-anywhere">RISING</span>
                      </span>
                    )}
                    {item.trend === "Falling" && (
                      <span className="inline-flex max-w-full items-center gap-0.5 rounded-md border border-rose-900/30 bg-rose-950/50 px-1.5 py-1 align-middle font-mono text-[9px] font-bold text-rose-400 sm:gap-1 sm:px-2.5">
                        <TrendingDown aria-hidden="true" className="size-3 shrink-0 sm:size-3.5" />
                        <span className="wrap-anywhere">FALLING</span>
                      </span>
                    )}
                    {item.trend === "Stable" && (
                      <span className="inline-flex max-w-full items-center rounded-md border border-white/5 bg-slate-900/50 px-1.5 py-1 align-middle font-mono text-[9px] font-bold text-slate-400 sm:px-2.5">
                        <span className="wrap-anywhere">STABLE</span>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </motion.div>

        {/* Catalytic Converter Valuation Card */}
        <motion.div
          variants={itemVariants}
          className="min-w-0 bg-slate-950/45 backdrop-blur-md border border-white/5 rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden shadow-xl sm:p-6"
        >
          {/* Subtle gradient light sweep */}
          <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-red-500/5 to-transparent pointer-events-none"></div>

          <div className="space-y-4">
            <h3 className="text-xs font-bold text-white uppercase tracking-widest font-mono border-l-2 border-red-500 pl-3">
              Catalytic Converter Quotes
            </h3>

            <p className="text-[11px] text-slate-400 leading-relaxed font-sans">
              Share the manufacturer&apos;s serial or part code with the yard to request a quote.
            </p>

            {whatsappRecipient ? (
              <form onSubmit={openWhatsApp} className="space-y-3.5 pt-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="catalytic-serial-input"
                    className="block text-[9px] uppercase tracking-widest font-mono text-slate-400 font-bold"
                  >
                    Enter Serial / Part Code
                  </label>
                  <input
                    id="catalytic-serial-input"
                    type="text"
                    value={serialNumber}
                    onChange={(event) => setSerialNumber(event.target.value)}
                    className="min-h-11 w-full min-w-0 bg-slate-900 border border-white/5 text-white font-mono p-3 rounded-lg text-base uppercase"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!serialNumber.trim()}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-extrabold text-[10px] uppercase py-3.5 px-4 rounded-xl flex items-center justify-center space-x-2 tracking-wider transition-all cursor-pointer border border-white/10 shadow-lg shadow-emerald-500/10 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Send aria-hidden="true" className="h-4 w-4" />
                  <span>Open WhatsApp</span>
                </button>
              </form>
            ) : (
              <a
                href="tel:+447557402755"
                className="flex min-h-11 items-center justify-center rounded-xl border border-white/10 bg-slate-900 px-4 text-[10px] font-bold uppercase tracking-wider text-white transition-colors hover:bg-slate-800"
              >
                Call the yard
              </a>
            )}
          </div>

          <div className="mt-8 pt-4 border-t border-white/5 text-[10px] text-slate-500 leading-relaxed font-mono">
            ⚙️ Don&apos;t know where the number is? Rub off rusty residue from the metal box near the exhaust manifold to locate the stamped code.
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
