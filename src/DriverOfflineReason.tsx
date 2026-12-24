
import React, { useState } from "react";
export type OfflineReasonId =
| "short_break"
| "maintenance"
| "shift_end"
| "emergency"
| "charging";
export interface OfflineReasonOption {
id: OfflineReasonId;
ar: string;
en: string;
}
export const OFFLINE_REASON_OPTIONS: OfflineReasonOption[] = [
{ id: "short_break", ar: "استراحة قصيرة", en: "Short break" },
{ id: "maintenance", ar: "صيانة", en: "Maintenance" },
{ id: "shift_end", ar: "نهاية الوردية", en: "End of shift" },
{ id: "emergency", ar: "طوارئ", en: "Emergency" },
{ id: "charging", ar: "شحن السيارة", en: "Charging vehicle" },
];

interface DriverOfflineReasonProps {
lang?: "ar" | "en";
isOpen: boolean;
selectedReason?: OfflineReasonId | null;
note?: string;
onConfirm: (reason: OfflineReasonId, note: string) => void;
onCancel: () => void;
}
export function DriverOfflineReason({
lang = "ar",
isOpen,
selectedReason = null,
note = "",
onConfirm,
onCancel,
}: DriverOfflineReasonProps) {
const [reason, setReason] = useState<OfflineReasonId>(selectedReason ?? "short_break");
const [customNote, setCustomNote] = useState<string>(note);
if (!isOpen) return null;
const isAr = lang === "ar";
return (
<div
role="dialog"
aria-modal="true"
style={{
marginTop: 12,
padding: 16,
borderRadius: 12,
border: "1px solid rgba(0,0,0,0.12)",
background: "#fff",
}}
>
<div style={{ fontWeight: 700, marginBottom: 8 }}>
{isAr ? "لماذا تريد إيقاف التوفر؟" : "Why are you going offline?"}
</div>
<div style={{ display: "grid", gap: 8, marginBottom: 12 }}>
{OFFLINE_REASON_OPTIONS.map((opt) => {
const active = reason === opt.id;
return (
<button
key={opt.id}
type="button"
onClick={() => setReason(opt.id)}
style={{
textAlign: isAr ? "right" : "left",
padding: "10px 12px",
borderRadius: 10,
border: active ? "2px solid #111827" : "1px solid #d1d5db",
background: active ? "#f3f4f6" : "#fff",
fontWeight: active ? 600 : 400,
cursor: "pointer",
}}
>
{isAr ? opt.ar : opt.en}
</button>
);
})}
</div>
<input
type="text"
value={customNote}
onChange={(e) => setCustomNote(e.target.value)}
placeholder={isAr ? "ملاحظة إضافية (اختياري)" : "Optional note"}
style={{
width: "100%",
padding: "8px 10px",
borderRadius: 8,
border: "1px solid #d1d5db",
marginBottom: 12,
boxSizing: "border-box",
}}
/>
<div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
<button
type="button"
onClick={onCancel}
style={{
padding: "8px 14px",
borderRadius: 8,
border: "1px solid #d1d5db",
background: "#fff",
cursor: "pointer",
}}
>
{isAr ? "إلغاء" : "Cancel"}
</button>
<button
type="button"
onClick={() => onConfirm(reason, customNote.trim())}
style={{
padding: "8px 14px",
borderRadius: 8,
border: "none",
background: "#111827",
color: "#fff",
fontWeight: 600,
cursor: "pointer",
}}
>
{isAr ? "تأكيد الإيقاف" : "Confirm offline"}
</button>
</div>
</div>
);
}
