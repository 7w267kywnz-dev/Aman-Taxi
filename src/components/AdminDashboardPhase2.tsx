import React, { useState } from "react";

export default function AdminDashboardPhase2() {
  const [tab, setTab] = useState<"drivers" | "riders">("drivers");
  const [drivers, setDrivers] = useState([
    { id: "1", name: "سامر حسن", vehicle: "هيونداي أكسنت", status: "pending", rating: 4.9 },
    { id: "2", name: "رامي ديب", vehicle: "كيا ريو", status: "active", rating: 4.7 },
    { id: "3", name: "نور علي", vehicle: "تويوتا كورولا", status: "banned", rating: 3.6 },
  ]);
  const [riders, setRiders] = useState([
    { id: "1", name: "دانا يوسف", phone: "+963 955 201 304", status: "active", wallet: 15000 },
    { id: "2", name: "فادي سليمان", phone: "+963 966 710 902", status: "banned", wallet: 0 },
  ]);

  const setDriverStatus = (id: string, status: string) =>
    setDrivers((prev) => prev.map((d) => (d.id === id ? { ...d, status } : d)));

  const toggleRiderBan = (id: string) =>
    setRiders((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: r.status === "active" ? "banned" : "active" } : r))
    );

  return (
    <div dir="rtl" className="p-6 space-y-5 bg-slate-50 min-h-screen">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">المرحلة 2: إدارة السائقين والركاب</h2>
        <div className="flex gap-2">
          <button onClick={() => setTab("drivers")} className={`px-3 py-1.5 rounded-lg text-sm border ${tab === "drivers" ? "bg-slate-900 text-white" : "bg-white"}`}>
            السائقون
          </button>
          <button onClick={() => setTab("riders")} className={`px-3 py-1.5 rounded-lg text-sm border ${tab === "riders" ? "bg-slate-900 text-white" : "bg-white"}`}>
            الركاب
          </button>
        </div>
      </div>

      {tab === "drivers" ? (
        <div className="space-y-3">
          {drivers.map((d) => (
            <div key={d.id} className="bg-white p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-semibold">{d.name} — <span className="text-xs text-slate-500">{d.vehicle}</span></div>
                <div className="text-xs text-slate-500">الحالة: {d.status} • التقييم: {d.rating} ★</div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => setDriverStatus(d.id, "active")} className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs">قبول</button>
                <button onClick={() => setDriverStatus(d.id, "banned")} className="px-3 py-1 rounded-lg bg-rose-600 text-white text-xs">حظر</button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {riders.map((r) => (
            <div key={r.id} className="bg-white p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-semibold">{r.name} — <span className="text-xs text-slate-500">{r.phone}</span></div>
                <div className="text-xs text-slate-500">الحالة: {r.status} • المحفظة: {r.wallet.toLocaleString()}</div>
              </div>
              <button onClick={() => toggleRiderBan(r.id)} className="px-3 py-1 rounded-lg bg-slate-900 text-white text-xs">
                {r.status === "active" ? "حظر" : "فك الحظر"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
