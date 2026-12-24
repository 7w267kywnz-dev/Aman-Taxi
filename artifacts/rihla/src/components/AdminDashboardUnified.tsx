import React, { useCallback, useEffect, useMemo, useState } from "react";

type SectionId =
  | "analytics"
  | "drivers"
  | "passengers"
  | "trips"
  | "pricing"
  | "financials"
  | "support"
  | "staff";

type Period = "day" | "week" | "month";

interface DriverItem {
  id: string;
  name: string;
  phone: string;
  avatarUrl: string;
  vehicle: string;
  carColor: string;
  plateNumber: string;
  status: "active" | "pending" | "banned";
  mapStatus: "available" | "in_trip" | "offline";
  rating: number;
  docs: { idCard: string; license: string; carPapers: string };
  notes: string[];
  balanceDue: number;
}

interface PassengerItem {
  id: string;
  name: string;
  phone: string;
  tripsCount: number;
  totalSpent: number;
  banned: boolean;
  recentTrips: string[];
}

interface TripItem {
  id: string;
  driver: string;
  passenger: string;
  from: string;
  to: string;
  date: string;
  waitMinutes: number;
  fare: number;
  status: "active" | "completed" | "cancelled";
}

interface PromoCode {
  id: string;
  code: string;
  type: "fixed" | "percent";
  value: number;
  expiresAt: string;
  maxUses: number;
}

interface TicketReply {
  id: string;
  sender: "admin" | "user";
  text: string;
  time: string;
}

interface TicketItem {
  id: string;
  category: "lost_item" | "driving" | "billing";
  user: string;
  summary: string;
  status: "open" | "resolved";
  replies: TicketReply[];
}

interface StaffRole {
  id: string;
  name: string;
  username: string;
  password: string; // في الإنتاج يُفضل تشفيرها وتخزينها في السيرفر (Backend)
  role: "super_admin" | "support_agent" | "finance_manager";
  allowedSections: SectionId[];
}

const ALL_SECTIONS: { id: SectionId; label: string }[] = [
  { id: "analytics", label: "1. الإحصائيات والخريطة" },
  { id: "drivers", label: "2. إدارة السائقين" },
  { id: "passengers", label: "3. إدارة الركاب" },
  { id: "trips", label: "4. الرحلات والعمليات" },
  { id: "pricing", label: "5. التسعير والعمولات" },
  { id: "financials", label: "6. المالية والتسوية" },
  { id: "support", label: "7. الدعم والشكاوى" },
  { id: "staff", label: "8. إدارة الموظفين" },
];

const ROLE_PERMISSIONS: Record<StaffRole["role"], { label: string; sections: SectionId[] }> = {
  super_admin: {
    label: "مدير عام (كامل الصلاحيات)",
    sections: ["analytics", "drivers", "passengers", "trips", "pricing", "financials", "support", "staff"],
  },
  support_agent: {
    label: "موظف دعم (الشكاوى فقط)",
    sections: ["support"],
  },
  finance_manager: {
    label: "محاسب / مالية",
    sections: ["financials", "analytics"],
  },
};

const STORAGE_STAFF_KEY = "aman_staff_accounts_v1";
const STORAGE_SESSION_KEY = "aman_staff_session_v1";

const DEFAULT_STAFF: StaffRole[] = [
  {
    id: "ST-1",
    name: "محمد حميشو",
    username: "admin",
    password: "123",
    role: "super_admin",
    allowedSections: ROLE_PERMISSIONS.super_admin.sections,
  },
  {
    id: "ST-2",
    name: "سارة أحمد",
    username: "sara.support",
    password: "123",
    role: "support_agent",
    allowedSections: ROLE_PERMISSIONS.support_agent.sections,
  },
  {
    id: "ST-3",
    name: "علي منصور",
    username: "ali.finance",
    password: "123",
    role: "finance_manager",
    allowedSections: ROLE_PERMISSIONS.finance_manager.sections,
  },
];

export default function AdminDashboardUnified() {
  const [staff, setStaff] = useState<StaffRole[]>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_STAFF_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return DEFAULT_STAFF;
  });

  const [sessionId, setSessionId] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(STORAGE_SESSION_KEY);
    } catch {
      return null;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_STAFF_KEY, JSON.stringify(staff));
    } catch {}
  }, [staff]);

  useEffect(() => {
    try {
      if (sessionId) window.localStorage.setItem(STORAGE_SESSION_KEY, sessionId);
      else window.localStorage.removeItem(STORAGE_SESSION_KEY);
    } catch {}
  }, [sessionId]);

  const currentStaff = useMemo(
    () => staff.find((s) => s.id === sessionId) ?? null,
    [staff, sessionId]
  );

  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);

  const visibleSections = useMemo(
    () => (currentStaff ? ALL_SECTIONS.filter((s) => currentStaff.allowedSections.includes(s.id)) : []),
    [currentStaff]
  );

  const [section, setSection] = useState<SectionId>("analytics");
  const [period, setPeriod] = useState<Period>("day");
  const [search, setSearch] = useState("");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<string>(() =>
    new Date().toLocaleTimeString("ar-SY")
  );
  const [notice, setNotice] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((c) => (c === msg ? null : c)), 3000);
  }, []);

  useEffect(() => {
    if (currentStaff && !currentStaff.allowedSections.includes(section)) {
      setSection(currentStaff.allowedSections[0] ?? "support");
    }
  }, [currentStaff, section]);

  const [mapFilter, setMapFilter] = useState<"all" | "available" | "in_trip" | "offline">("all");
  const kpisByPeriod: Record<
    Period,
    {
      total: number;
      completed: number;
      cancelled: number;
      active: number;
      revenue: number;
      onlineDrivers: number;
      newRiders: number;
    }
  > = {
    day: { total: 148, completed: 129, cancelled: 11, active: 8, revenue: 1840000, onlineDrivers: 42, newRiders: 19 },
    week: { total: 960, completed: 855, cancelled: 67, active: 38, revenue: 12150000, onlineDrivers: 76, newRiders: 114 },
    month: { total: 4120, completed: 3710, cancelled: 265, active: 145, revenue: 51900000, onlineDrivers: 128, newRiders: 490 },
  };

  const [driverFilter, setDriverFilter] = useState<"all" | "active" | "pending" | "banned">("all");
  const [selectedDriverId, setSelectedDriverId] = useState<string>("DR-1");
  const [rejectReason, setRejectReason] = useState("");
  const [drivers, setDrivers] = useState<DriverItem[]>([
    {
      id: "DR-1",
      name: "سامر حسن",
      phone: "+963 944 111 222",
      avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=Samer%20Hassan",
      vehicle: "هيونداي أكسنت",
      carColor: "أبيض",
      plateNumber: "اللاذقية 418290",
      status: "pending",
      mapStatus: "available",
      rating: 4.9,
      docs: { idCard: "هوية_سامر.pdf", license: "رخصة_قيادة.pdf", carPapers: "بيان_مركبة.pdf" },
      notes: ["راكب: التزام ممتاز بالمواعيد"],
      balanceDue: 145000,
    },
    {
      id: "DR-2",
      name: "رامي ديب",
      phone: "+963 933 222 333",
      avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=Rami%20Deeb",
      vehicle: "كيا ريو",
      carColor: "فضي",
      plateNumber: "اللاذقية 772104",
      status: "active",
      mapStatus: "in_trip",
      rating: 4.7,
      docs: { idCard: "هوية_رامي.pdf", license: "رخصة_قيادة.pdf", carPapers: "بيان_مركبة.pdf" },
      notes: ["راكب: قيادة هادئة"],
      balanceDue: 210000,
    },
    {
      id: "DR-3",
      name: "نور علي",
      phone: "+963 988 333 444",
      avatarUrl: "https://api.dicebear.com/7.x/initials/svg?seed=Nour%20Ali",
      vehicle: "تويوتا كورولا",
      carColor: "أسود",
      plateNumber: "اللاذقية 509312",
      status: "banned",
      mapStatus: "offline",
      rating: 3.6,
      docs: { idCard: "هوية_نور.pdf", license: "رخصة_منتهية.pdf", carPapers: "بيان_مركبة.pdf" },
      notes: ["ملاحظة: إلغاء متكرر بعد القبول"],
      balanceDue: 0,
    },
  ]);

  const [editForm, setEditForm] = useState({
    name: "",
    phone: "",
    vehicle: "",
    carColor: "",
    plateNumber: "",
    avatarUrl: "",
  });

  const [passengers, setPassengers] = useState<PassengerItem[]>([
    {
      id: "PA-1",
      name: "دانا يوسف",
      phone: "+963 955 700 101",
      tripsCount: 24,
      totalSpent: 310000,
      banned: false,
      recentTrips: ["TR-101 (الزراعة ← المشروع السابع)", "TR-103 (الصليبة ← الأوقاف)"],
    },
    {
      id: "PA-2",
      name: "فادي سليمان",
      phone: "+963 966 800 202",
      tripsCount: 9,
      totalSpent: 112000,
      banned: false,
      recentTrips: ["TR-102 (الكورنيش الجنوبي ← الجامعة)"],
    },
  ]);
  const [adjustmentAmount, setAdjustmentAmount] = useState<number>(10000);

  const [tripFilter, setTripFilter] = useState<"all" | "active" | "completed" | "cancelled">("all");
  const [tripDateFilter, setTripDateFilter] = useState<string>("");
  const [selectedTripId, setSelectedTripId] = useState<string>("TR-101");
  const [dispatchDriver, setDispatchDriver] = useState<string>("سامر حسن");
  const [trips, setTrips] = useState<TripItem[]>([
    { id: "TR-101", driver: "غير معيّن", passenger: "دانا يوسف", from: "الزراعة", to: "المشروع السابع", date: "2026-12-22", waitMinutes: 4, fare: 12000, status: "active" },
    { id: "TR-102", driver: "رامي ديب", passenger: "فادي سليمان", from: "الكورنيش الجنوبي", to: "الجامعة", date: "2026-12-22", waitMinutes: 2, fare: 9500, status: "completed" },
    { id: "TR-103", driver: "سامر حسن", passenger: "دانا يوسف", from: "الصليبة", to: "الأوقاف", date: "2026-12-21", waitMinutes: 6, fare: 8000, status: "cancelled" },
  ]);

  const [baseFare, setBaseFare] = useState(3000);
  const [perKm, setPerKm] = useState(1200);
  const [waitPerMin, setWaitPerMin] = useState(300);
  const [categoryTier, setCategoryTier] = useState<"economy" | "vip" | "taxi">("taxi");
  const [surgeEnabled, setSurgeEnabled] = useState(false);
  const [surgeZone, setSurgeZone] = useState("اللاذقية — وسط المدينة");
  const [surgeMultiplier, setSurgeMultiplier] = useState(1.3);
  const [promos, setPromos] = useState<PromoCode[]>([
    { id: "PR-1", code: "AMAN20", type: "percent", value: 20, expiresAt: "2026-12-31", maxUses: 500 },
  ]);
  const [newPromoCode, setNewPromoCode] = useState("");
  const [newPromoValue, setNewPromoValue] = useState(2000);

  const [cashCollected] = useState(31400000);
  const [shamCashCollected] = useState(20500000);
  const [payoutLog, setPayoutLog] = useState<string[]>([
    "تسوية مستحقات رامي ديب — 150,000 ل.س (شام كاش)",
  ]);

  const [tickets, setTickets] = useState<TicketItem[]>([
    {
      id: "TK-1",
      category: "lost_item",
      user: "دانا يوسف",
      summary: "نسيان حقيبة في المقعد الخلفي",
      status: "open",
      replies: [
        { id: "R-1", sender: "user", text: "نسيت حقيبة سوداء بعد رحلة الزراعة.", time: "09:10 م" },
      ],
    },
    {
      id: "TK-2",
      category: "billing",
      user: "فادي سليمان",
      summary: "اعتراض على رسوم الانتظار",
      status: "resolved",
      replies: [
        { id: "R-2", sender: "admin", text: "تمت مراجعة العداد وإضافة تعويض للرصيد.", time: "08:40 م" },
      ],
    },
  ]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [pushAudience, setPushAudience] = useState<"riders" | "drivers">("riders");
  const [pushMessage, setPushMessage] = useState("");

  // Staff creation & editing state
  const [newStaffName, setNewStaffName] = useState("");
  const [newStaffUsername, setNewStaffUsername] = useState("");
  const [newStaffPassword, setNewStaffPassword] = useState("");
  const [newStaffRole, setNewStaffRole] = useState<StaffRole["role"]>("support_agent");
  const [newStaffSections, setNewStaffSections] = useState<SectionId[]>(ROLE_PERMISSIONS.support_agent.sections);

  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [editStaffForm, setEditStaffForm] = useState<{
    name: string;
    username: string;
    password: string;
    role: StaffRole["role"];
    allowedSections: SectionId[];
  }>({
    name: "",
    username: "",
    password: "",
    role: "support_agent",
    allowedSections: ["support"],
  });

  const startEditStaff = (s: StaffRole) => {
    setEditingStaffId(s.id);
    setEditStaffForm({
      name: s.name,
      username: s.username,
      password: s.password,
      role: s.role,
      allowedSections: [...s.allowedSections],
    });
  };

  const saveEditStaff = () => {
    if (!editingStaffId) return;
    const uname = editStaffForm.username.trim().toLowerCase();
    if (!editStaffForm.name.trim() || !uname) return;

    setStaff((prev) =>
      prev.map((s) =>
        s.id === editingStaffId
          ? {
              ...s,
              name: editStaffForm.name.trim(),
              username: uname,
              password: editStaffForm.password.trim() ? editStaffForm.password : s.password,
              role: editStaffForm.role,
              allowedSections: editStaffForm.allowedSections.length
                ? editStaffForm.allowedSections
                : ["support"],
            }
          : s
      )
    );
    notify(`تم تحديث بيانات وحساب الموظف ${editStaffForm.name}`);
    setEditingStaffId(null);
  };

  const syncDashboard = useCallback(async () => {
    if (!currentStaff) return;
    setIsSyncing(true);
    try {
      const res = await fetch(`/api/admin/overview?period=${period}`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.drivers)) setDrivers(data.drivers);
        if (Array.isArray(data?.trips)) setTrips(data.trips);
        if (Array.isArray(data?.tickets)) setTickets(data.tickets);
      }
    } catch {
      // الاحتفاظ بالبيانات المحلية عند عدم توفر الخادم
    } finally {
      setLastSync(new Date().toLocaleTimeString("ar-SY"));
      setIsSyncing(false);
    }
  }, [currentStaff, period]);

  useEffect(() => {
    if (!autoRefresh || !currentStaff) return;
    const timer = window.setInterval(() => {
      void syncDashboard();
    }, 20000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, currentStaff, syncDashboard]);

  const selectedDriver = drivers.find((d) => d.id === selectedDriverId) ?? drivers[0];

  useEffect(() => {
    if (!selectedDriver) return;
    setEditForm({
      name: selectedDriver.name,
      phone: selectedDriver.phone,
      vehicle: selectedDriver.vehicle,
      carColor: selectedDriver.carColor,
      plateNumber: selectedDriver.plateNumber,
      avatarUrl: selectedDriver.avatarUrl,
    });
  }, [selectedDriver]);

  const q = search.trim().toLowerCase();
  const currentKpi = kpisByPeriod[period];
  const selectedTrip = trips.find((t) => t.id === selectedTripId) ?? trips[0];

  const filteredDrivers = useMemo(
    () =>
      drivers.filter(
        (d) =>
          (driverFilter === "all" || d.status === driverFilter) &&
          (!q ||
            d.name.toLowerCase().includes(q) ||
            d.vehicle.toLowerCase().includes(q) ||
            d.plateNumber.toLowerCase().includes(q) ||
            d.phone.toLowerCase().includes(q))
      ),
    [drivers, driverFilter, q]
  );

  const filteredTrips = useMemo(
    () =>
      trips.filter(
        (t) =>
          (tripFilter === "all" || t.status === tripFilter) &&
          (!tripDateFilter || t.date === tripDateFilter) &&
          (!q || t.id.toLowerCase().includes(q) || t.driver.toLowerCase().includes(q) || t.passenger.toLowerCase().includes(q))
      ),
    [trips, tripFilter, tripDateFilter, q]
  );

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const uname = loginUsername.trim().toLowerCase();
    const pass = loginPassword;

    try {
      const res = await fetch("/api/admin/staff/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: uname, password: pass }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.staff?.id) {
          setSessionId(data.staff.id);
          setLoginUsername("");
          setLoginPassword("");
          return;
        }
      }
    } catch {}

    const found = staff.find(
      (s) => s.username.toLowerCase() === uname && s.password === pass
    );
    if (!found) {
      setLoginError("اسم المستخدم أو كلمة السر غير صحيحة.");
      return;
    }
    setSessionId(found.id);
    setSection(found.allowedSections[0] ?? "support");
    setLoginUsername("");
    setLoginPassword("");
  };

  const setDriverStatus = (id: string, status: DriverItem["status"], note?: string) => {
    setDrivers((prev) =>
      prev.map((d) =>
        d.id === id ? { ...d, status, notes: note ? [...d.notes, note] : d.notes } : d
      )
    );
    notify(`تم تحديث حالة السائق ${id} إلى ${status}`);
  };

  const saveDriverProfile = () => {
    if (!selectedDriver) return;
    setDrivers((prev) =>
      prev.map((d) =>
        d.id === selectedDriver.id
          ? {
              ...d,
              name: editForm.name.trim() || d.name,
              phone: editForm.phone.trim() || d.phone,
              vehicle: editForm.vehicle.trim() || d.vehicle,
              carColor: editForm.carColor.trim() || d.carColor,
              plateNumber: editForm.plateNumber.trim() || d.plateNumber,
              avatarUrl: editForm.avatarUrl.trim() || d.avatarUrl,
            }
          : d
      )
    );
    notify(`تم حفظ بيانات السائق ${editForm.name || selectedDriver.name}`);
  };

  const sendTicketReply = async (ticketId: string) => {
    const text = (replyDrafts[ticketId] ?? "").trim();
    if (!text) return;

    const reply: TicketReply = {
      id: `R-${Date.now()}`,
      sender: "admin",
      text,
      time: new Date().toLocaleTimeString("ar-SY", { hour: "2-digit", minute: "2-digit" }),
    };

    setTickets((prev) =>
      prev.map((tk) =>
        tk.id === ticketId ? { ...tk, replies: [...tk.replies, reply] } : tk
      )
    );
    setReplyDrafts((prev) => ({ ...prev, [ticketId]: "" }));
    notify(`تم إرسال الرد على التذكرة ${ticketId}`);

    try {
      await fetch(`/api/admin/support/${ticketId}/replies`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
    } catch {}
  };

  const toggleStaffSection = (staffId: string, sec: SectionId) => {
    setStaff((prev) =>
      prev.map((s) => {
        if (s.id !== staffId) return s;
        const exists = s.allowedSections.includes(sec);
        const nextSections = exists
          ? s.allowedSections.filter((x) => x !== sec)
          : [...s.allowedSections, sec];
        return { ...s, allowedSections: nextSections.length ? nextSections : ["support"] };
      })
    );
  };

  const exportFinancialCsv = () => {
    const rows = [
      ["metric", "value"],
      ["total_revenue", String(cashCollected + shamCashCollected)],
      ["cash_collected", String(cashCollected)],
      ["sham_cash_collected", String(shamCashCollected)],
    ];
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(",")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `aman-financials-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify("تم تصدير التقرير المالي CSV");
  };

  if (!currentStaff) {
    return (
      <div dir="rtl" className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-2xl border p-6 space-y-5 shadow-sm">
          <div>
            <h1 className="text-xl font-bold text-slate-900">دخول لوحة تحكم أمان</h1>
            <p className="text-xs text-slate-500 mt-1">
              أدخل اسم المستخدم وكلمة السر الخاصة بحسابك لعرض الأقسام المخصصة لك فقط.
            </p>
          </div>

          {loginError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700">
              {loginError}
            </div>
          )}

          <form onSubmit={(e) => void handleLogin(e)} className="space-y-3 text-sm">
            <label className="block space-y-1">
              <span className="text-xs text-slate-600">اسم المستخدم (Username)</span>
              <input
                type="text"
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                placeholder="مثال: ahmed أو sara.support"
                className="w-full px-3.5 py-2.5 rounded-xl border bg-slate-50 focus:bg-white focus:outline-none"
                required
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-600">كلمة السر</span>
              <input
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl border bg-slate-50 focus:bg-white focus:outline-none"
                required
              />
            </label>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-semibold hover:bg-slate-800"
            >
              تسجيل الدخول
            </button>
          </form>

          <div className="border-t pt-3 text-[11px] text-slate-500 space-y-1">
            <div className="font-semibold text-slate-700">حسابات تجريبية (كلمة السر: 123):</div>
            <div>• <span className="font-mono">admin</span> — مدير عام (كل الأقسام)</div>
            <div>• <span className="font-mono">sara.support</span> — دعم فني (الشكاوى فقط)</div>
            <div>• <span className="font-mono">ali.finance</span> — مالية (المالية والإحصائيات)</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div dir="rtl" className="min-h-screen bg-slate-100 text-slate-900">
      <header className="sticky top-0 z-20 bg-white border-b px-6 py-3 space-y-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold">لوحة تحكم أمان — الخطة الكاملة</h1>
            <p className="text-xs text-slate-500">
              المستخدم: <span className="font-semibold text-slate-800">{currentStaff.name}</span> (@{currentStaff.username}) • آخر مزامنة: {lastSync}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث عام..."
              className="px-3 py-1.5 rounded-lg border text-sm bg-slate-50"
            />
            <button
              type="button"
              onClick={() => void syncDashboard()}
              disabled={isSyncing}
              className="px-3 py-1.5 rounded-lg border text-xs bg-white hover:bg-slate-50"
            >
              {isSyncing ? "جاري المزامنة..." : "تحديث"}
            </button>
            <button
              type="button"
              onClick={() => setAutoRefresh((v) => !v)}
              className={`px-3 py-1.5 rounded-lg border text-xs ${
                autoRefresh ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-50 text-slate-600"
              }`}
            >
              {autoRefresh ? "تلقائي: مفعل" : "تلقائي: متوقف"}
            </button>
            <button
              type="button"
              onClick={() => setSessionId(null)}
              className="px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-xs font-medium hover:bg-rose-100"
            >
              تسجيل خروج
            </button>
          </div>
        </div>

        <nav className="flex flex-wrap gap-2">
          {visibleSections.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSection(s.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                section === s.id
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {s.label}
            </button>
          ))}
        </nav>
      </header>

      {notice && (
        <div className="mx-6 mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      <main className="p-6 space-y-6">
        {section === "analytics" && currentStaff.allowedSections.includes("analytics") && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">المؤشرات الرئيسية (KPIs)</h2>
              <div className="flex gap-2">
                {(["day", "week", "month"] as Period[]).map((p) => (
                  <button key={p} type="button" onClick={() => setPeriod(p)} className={`px-3 py-1 rounded-lg text-xs border ${period === p ? "bg-slate-900 text-white" : "bg-white text-slate-700"}`}>
                    {p === "day" ? "اليوم" : p === "week" ? "الأسبوع" : "الشهر"}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-4 rounded-xl border"><div className="text-xs text-slate-500">إجمالي الرحلات</div><div className="text-2xl font-bold mt-1">{currentKpi.total}</div></div>
              <div className="bg-white p-4 rounded-xl border"><div className="text-xs text-slate-500">إجمالي الأرباح</div><div className="text-2xl font-bold mt-1">{currentKpi.revenue.toLocaleString()}</div></div>
              <div className="bg-white p-4 rounded-xl border"><div className="text-xs text-slate-500">السائقون النشطون (Online)</div><div className="text-2xl font-bold mt-1">{currentKpi.onlineDrivers}</div></div>
              <div className="bg-white p-4 rounded-xl border"><div className="text-xs text-slate-500">الركاب الجدد</div><div className="text-2xl font-bold mt-1">{currentKpi.newRiders}</div></div>
            </div>
          </section>
        )}

        {section === "drivers" && currentStaff.allowedSections.includes("drivers") && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">إدارة السائقين وتوثيق الوثائق</h2>
              <div className="flex gap-2">
                {(["all", "active", "pending", "banned"] as const).map((st) => (
                  <button key={st} type="button" onClick={() => setDriverFilter(st)} className={`px-3 py-1 rounded-lg text-xs border ${driverFilter === st ? "bg-slate-900 text-white" : "bg-white"}`}>
                    {st === "all" ? "الكل" : st === "active" ? "نشط" : st === "pending" ? "بانتظار التفعيل" : "محظور"}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="space-y-2">
                {filteredDrivers.map((d) => (
                  <button key={d.id} type="button" onClick={() => setSelectedDriverId(d.id)} className={`w-full text-right p-4 rounded-xl border bg-white flex items-center gap-3 ${selectedDriver?.id === d.id ? "ring-2 ring-slate-900" : ""}`}>
                    <img src={d.avatarUrl} alt={d.name} className="h-11 w-11 rounded-full object-cover border bg-slate-100 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{d.name} — {d.vehicle}</div>
                      <div className="text-xs text-slate-500 truncate">{d.carColor} • {d.plateNumber} • {d.phone}</div>
                    </div>
                  </button>
                ))}
              </div>
              {selectedDriver && (
                <div className="lg:col-span-2 bg-white p-5 rounded-xl border space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                    <label className="space-y-1"><span className="text-slate-600">اسم السائق</span><input type="text" value={editForm.name} onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))} className="w-full px-3 py-2 rounded-lg border bg-slate-50" /></label>
                    <label className="space-y-1"><span className="text-slate-600">رقم الهاتف</span><input type="text" value={editForm.phone} onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))} className="w-full px-3 py-2 rounded-lg border bg-slate-50" /></label>
                    <label className="space-y-1"><span className="text-slate-600">نوع السيارة</span><input type="text" value={editForm.vehicle} onChange={(e) => setEditForm((f) => ({ ...f, vehicle: e.target.value }))} className="w-full px-3 py-2 rounded-lg border bg-slate-50" /></label>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={saveDriverProfile} className="px-4 py-1.5 rounded-lg bg-slate-900 text-white text-xs">حفظ بيانات السائق</button>
                    <button type="button" onClick={() => setDriverStatus(selectedDriver.id, "active")} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs">قبول السائق</button>
                    <button type="button" onClick={() => setDriverStatus(selectedDriver.id, "banned", `رفض/حظر: ${rejectReason || "غير محدد"}`)} className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs">رفض / حظر</button>
                  </div>
                  <input type="text" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="سبب الرفض..." className="w-full px-3 py-2 rounded-lg border text-sm bg-slate-50" />
                </div>
              )}
            </div>
          </section>
        )}

        {section === "passengers" && currentStaff.allowedSections.includes("passengers") && (
          <section className="space-y-3">
            {passengers.map((p) => (
              <div key={p.id} className="bg-white p-4 rounded-xl border flex justify-between items-center">
                <div><div className="font-semibold">{p.name}</div><div className="text-xs text-slate-500">{p.phone}</div></div>
                <button type="button" onClick={() => setPassengers((prev) => prev.map((x) => x.id === p.id ? { ...x, totalSpent: Math.max(0, x.totalSpent - adjustmentAmount) } : x))} className="px-3 py-1 rounded-lg bg-sky-600 text-white text-xs">تعويض</button>
              </div>
            ))}
          </section>
        )}

        {section === "trips" && currentStaff.allowedSections.includes("trips") && (
          <section className="space-y-2">
            {filteredTrips.map((t) => (
              <div key={t.id} className="bg-white p-4 rounded-xl border flex justify-between">
                <div><div className="font-semibold">{t.id} — {t.from} ← {t.to}</div><div className="text-xs text-slate-500">{t.driver} • {t.passenger}</div></div>
                <button type="button" onClick={() => setSelectedTripId(t.id)} className="px-3 py-1 rounded-lg bg-slate-900 text-white text-xs">تفاصيل</button>
              </div>
            ))}
          </section>
        )}

        {section === "pricing" && currentStaff.allowedSections.includes("pricing") && (
          <section className="bg-white p-5 rounded-xl border space-y-3">
            <div className="grid grid-cols-3 gap-2 text-xs">
              <input type="number" value={baseFare} onChange={(e) => setBaseFare(Number(e.target.value) || 0)} className="px-2.5 py-1.5 rounded-lg border" />
              <input type="number" value={perKm} onChange={(e) => setPerKm(Number(e.target.value) || 0)} className="px-2.5 py-1.5 rounded-lg border" />
              <input type="number" value={waitPerMin} onChange={(e) => setWaitPerMin(Number(e.target.value) || 0)} className="px-2.5 py-1.5 rounded-lg border" />
            </div>
            <button type="button" onClick={() => notify("تم حفظ التسعيرة")} className="px-4 py-1.5 rounded-lg bg-slate-900 text-white text-xs">حفظ</button>
          </section>
        )}

        {section === "financials" && currentStaff.allowedSections.includes("financials") && (
          <section className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-base font-bold">المالية وتسوية الحسابات</h2>
              <button type="button" onClick={exportFinancialCsv} className="px-3 py-1.5 rounded-lg border bg-white text-xs">تصدير CSV</button>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-white p-4 rounded-xl border"><div className="text-xs text-slate-500">الإجمالي</div><div className="text-xl font-bold">{(cashCollected + shamCashCollected).toLocaleString()}</div></div>
              <div className="bg-white p-4 rounded-xl border"><div className="text-xs text-slate-500">كاش</div><div className="text-xl font-bold">{cashCollected.toLocaleString()}</div></div>
              <div className="bg-white p-4 rounded-xl border"><div className="text-xs text-slate-500">شام كاش</div><div className="text-xl font-bold">{shamCashCollected.toLocaleString()}</div></div>
            </div>
          </section>
        )}

        {section === "support" && currentStaff.allowedSections.includes("support") && (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white p-4 rounded-xl border space-y-3">
              <h2 className="font-bold text-sm">تذاكر الدعم والشكاوى</h2>
              {tickets.map((tk) => (
                <div key={tk.id} className="p-3 rounded-lg border bg-slate-50 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold">{tk.id} — {tk.summary}</div>
                      <div className="text-slate-500">{tk.user} • {tk.category} • {tk.status}</div>
                    </div>
                    <button type="button" onClick={() => setTickets((prev) => prev.map((x) => x.id === tk.id ? { ...x, status: x.status === "open" ? "resolved" : "open" } : x))} className="px-2.5 py-1 rounded bg-slate-900 text-white shrink-0">
                      {tk.status === "open" ? "إغلاق التذكرة" : "إعادة فتح"}
                    </button>
                  </div>
                  <div className="space-y-1.5 border-t pt-2">
                    {tk.replies.map((rp) => (
                      <div key={rp.id} className={`rounded-lg px-2.5 py-1.5 ${rp.sender === "admin" ? "bg-slate-900 text-white" : "bg-white border text-slate-700"}`}>
                        <div className="flex justify-between text-[10px] opacity-75 mb-0.5"><span>{rp.sender === "admin" ? "الإدارة" : tk.user}</span><span>{rp.time}</span></div>
                        <div>{rp.text}</div>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    <input type="text" value={replyDrafts[tk.id] ?? ""} onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [tk.id]: e.target.value }))} placeholder="اكتب ردك على العميل..." className="flex-1 px-2.5 py-1.5 rounded-lg border bg-white" />
                    <button type="button" onClick={() => void sendTicketReply(tk.id)} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-medium shrink-0">رد</button>
                  </div>
                </div>
              ))}
            </div>
            <div className="bg-white p-4 rounded-xl border space-y-3">
              <h2 className="font-bold text-sm">التنبيهات الجماعية (Push)</h2>
              <div className="flex gap-2 text-xs">
                <button type="button" onClick={() => setPushAudience("riders")} className={`px-3 py-1 rounded border ${pushAudience === "riders" ? "bg-slate-900 text-white" : ""}`}>الركاب</button>
                <button type="button" onClick={() => setPushAudience("drivers")} className={`px-3 py-1 rounded border ${pushAudience === "drivers" ? "bg-slate-900 text-white" : ""}`}>السائقون</button>
              </div>
              <textarea value={pushMessage} onChange={(e) => setPushMessage(e.target.value)} placeholder="اكتب نص الإشعار الجماعي..." className="w-full px-3 py-2 rounded-lg border text-xs bg-slate-50 min-h-[80px]" />
              <button type="button" onClick={() => { if (!pushMessage.trim()) return; notify(`تم إرسال الإشعار إلى ${pushAudience === "riders" ? "الركاب" : "السائقين"}`); setPushMessage(""); }} className="px-4 py-1.5 rounded-lg bg-slate-900 text-white text-xs">إرسال إشعار</button>
            </div>
          </section>
        )}

        {section === "staff" && currentStaff.allowedSections.includes("staff") && (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white p-5 rounded-xl border space-y-3">
              {editingStaffId ? (
                <>
                  <h2 className="font-bold text-sm">تعديل حساب موظف</h2>
                  <div className="space-y-2.5 text-xs">
                    <input value={editStaffForm.name} onChange={(e) => setEditStaffForm((f) => ({ ...f, name: e.target.value }))} placeholder="اسم الموظف" className="w-full px-3 py-2 rounded-lg border bg-slate-50" />
                    <input value={editStaffForm.username} onChange={(e) => setEditStaffForm((f) => ({ ...f, username: e.target.value }))} placeholder="اسم المستخدم (username)" className="w-full px-3 py-2 rounded-lg border bg-slate-50" />
                    <input type="text" value={editStaffForm.password} onChange={(e) => setEditStaffForm((f) => ({ ...f, password: e.target.value }))} placeholder="كلمة السر الجديدة" className="w-full px-3 py-2 rounded-lg border bg-slate-50" />
                    <select
                      value={editStaffForm.role}
                      onChange={(e) => {
                        const role = e.target.value as StaffRole["role"];
                        setEditStaffForm((f) => ({ ...f, role, allowedSections: ROLE_PERMISSIONS[role].sections }));
                      }}
                      className="w-full px-3 py-2 rounded-lg border bg-slate-50"
                    >
                      <option value="super_admin">مدير عام</option>
                      <option value="support_agent">موظف دعم</option>
                      <option value="finance_manager">محاسب / مالية</option>
                    </select>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {ALL_SECTIONS.map((sec) => {
                        const active = editStaffForm.allowedSections.includes(sec.id);
                        return (
                          <button
                            key={sec.id}
                            type="button"
                            onClick={() =>
                              setEditStaffForm((f) => ({
                                ...f,
                                allowedSections: f.allowedSections.includes(sec.id)
                                  ? f.allowedSections.filter((x) => x !== sec.id)
                                  : [...f.allowedSections, sec.id],
                              }))
                            }
                            className={`px-2.5 py-1 rounded text-[11px] border ${active ? "bg-slate-900 text-white border-slate-900" : "bg-slate-50 text-slate-500"}`}
                          >
                            {sec.label.replace(/^\d+\.\s*/, "")}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex gap-2 pt-2">
                      <button type="button" onClick={saveEditStaff} className="flex-1 py-2 rounded-lg bg-emerald-600 text-white font-medium">حفظ التعديلات</button>
                      <button type="button" onClick={() => setEditingStaffId(null)} className="px-4 py-2 rounded-lg border bg-slate-50">إلغاء</button>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="font-bold text-sm">إضافة موظف جديد (Username + كلمة سر + صلاحيات)</h2>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const uname = newStaffUsername.trim().toLowerCase();
                      if (!newStaffName.trim() || !uname || !newStaffPassword.trim()) return;
                      const created: StaffRole = {
                        id: `ST-${Date.now()}`,
                        name: newStaffName.trim(),
                        username: uname,
                        password: newStaffPassword,
                        role: newStaffRole,
                        allowedSections: newStaffSections.length ? newStaffSections : ["support"],
                      };
                      setStaff((prev) => [...prev, created]);
                      setNewStaffName("");
                      setNewStaffUsername("");
                      setNewStaffPassword("");
                      notify(`تم إنشاء حساب الموظف ${created.name} (@${created.username})`);
                    }}
                    className="space-y-2.5 text-xs"
                  >
                    <input value={newStaffName} onChange={(e) => setNewStaffName(e.target.value)} placeholder="اسم الموظف (مثال: أحمد)" className="w-full px-3 py-2 rounded-lg border bg-slate-50" required />
                    <input value={newStaffUsername} onChange={(e) => setNewStaffUsername(e.target.value)} placeholder="اسم المستخدم (username)" className="w-full px-3 py-2 rounded-lg border bg-slate-50" required />
                    <input type="password" value={newStaffPassword} onChange={(e) => setNewStaffPassword(e.target.value)} placeholder="كلمة السر" className="w-full px-3 py-2 rounded-lg border bg-slate-50" required />
                    <select
                      value={newStaffRole}
                      onChange={(e) => {
                        const role = e.target.value as StaffRole["role"];
                        setNewStaffRole(role);
                        setNewStaffSections(ROLE_PERMISSIONS[role].sections);
                      }}
                      className="w-full px-3 py-2 rounded-lg border bg-slate-50"
                    >
                      <option value="super_admin">مدير عام</option>
                      <option value="support_agent">موظف دعم</option>
                      <option value="finance_manager">محاسب / مالية</option>
                    </select>
                    <div className="space-y-1 pt-1">
                      <div className="text-slate-600 font-semibold">الأقسام المسموحة له:</div>
                      <div className="flex flex-wrap gap-1.5">
                        {ALL_SECTIONS.map((sec) => {
                          const active = newStaffSections.includes(sec.id);
                          return (
                            <button
                              key={sec.id}
                              type="button"
                              onClick={() =>
                                setNewStaffSections((prev) =>
                                  prev.includes(sec.id) ? prev.filter((x) => x !== sec.id) : [...prev, sec.id]
                                )
                              }
                              className={`px-2.5 py-1 rounded text-[11px] border ${active ? "bg-slate-900 text-white border-slate-900" : "bg-slate-50 text-slate-500"}`}
                            >
                              {sec.label.replace(/^\d+\.\s*/, "")}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <button type="submit" className="w-full py-2 rounded-lg bg-emerald-600 text-white font-medium">إنشاء حساب الموظف</button>
                  </form>
                </>
              )}
            </div>

            <div className="bg-white p-5 rounded-xl border space-y-3">
              <h2 className="font-bold text-sm">حسابات الموظفين وتعديل صلاحياتهم</h2>
              <div className="space-y-3 text-xs">
                {staff.map((s) => (
                  <div key={s.id} className="p-3 rounded-xl border bg-slate-50 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold">{s.name}</div>
                        <div className="text-slate-500">@{s.username} • {s.role}</div>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEditStaff(s)}
                          className="px-2.5 py-1 rounded border bg-white text-slate-800 hover:bg-slate-100"
                        >
                          تعديل
                        </button>
                        {s.id !== "ST-1" && (
                          <button
                            type="button"
                            onClick={() => setStaff((prev) => prev.filter((x) => x.id !== s.id))}
                            className="px-2 py-1 rounded border border-rose-200 bg-rose-50 text-rose-700"
                          >
                            حذف
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1 border-t">
                      {ALL_SECTIONS.map((sec) => {
                        const active = s.allowedSections.includes(sec.id);
                        return (
                          <button
                            key={sec.id}
                            type="button"
                            onClick={() => toggleStaffSection(s.id, sec.id)}
                            className={`px-2 py-0.5 rounded text-[10px] border ${active ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-white text-slate-400"}`}
                          >
                            {sec.label.replace(/^\d+\.\s*/, "")}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
