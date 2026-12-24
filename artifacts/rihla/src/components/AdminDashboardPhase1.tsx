import React, { useEffect, useState } from "react";

export default function AdminDashboardPhase1() {
  const [range, setRange] = useState<"today" | "week" | "month">("today");
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    fetch(`/api/dashboard?range=${range}`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setData(d))
      .catch(() => {});
  }, [range]);

  return (
    <div dir="rtl" className="p-6 space-y-6 bg-slate-50 min-h-screen">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">لوحة التحكم — المرحلة 1</h1>
        <div className="flex gap-2">
          {(["today", "week", "month"] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`px-3 py-1.5 rounded-lg text-sm border ${
                range === r ? "bg-slate-900 text-white" : "bg-white text-slate-700"
              }`}
            >
              {r === "today" ? "اليوم" : r === "week" ? "الأسبوع" : "الشهر"}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border">
          <div className="text-xs text-slate-500">إجمالي الرحلات</div>
          <div className="text-2xl font-bold mt-1">{data?.trips?.total ?? "—"}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border">
          <div className="text-xs text-slate-500">إجمالي الأرباح</div>
          <div className="text-2xl font-bold mt-1">{data?.revenue?.total ?? "—"}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border">
          <div className="text-xs text-slate-500">السائقون المتصلون</div>
          <div className="text-2xl font-bold mt-1">{data?.drivers?.online ?? "—"}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border">
          <div className="text-xs text-slate-500">الركاب الجدد</div>
          <div className="text-2xl font-bold mt-1">{data?.riders?.newCount ?? "—"}</div>
        </div>
      </div>

      <div className="bg-white p-5 rounded-xl border text-sm text-slate-600">
        الخريطة الحية جاهزة للربط مع إحداثيات السائقين (أخضر: متوفر، أزرق: في رحلة، رمادي: غير متصل).
      </div>
    </div>
  );
}
