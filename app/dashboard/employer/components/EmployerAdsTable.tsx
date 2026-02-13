import { Car, PencilLine, Trash2 } from "lucide-react";

const rows = [
  { id: 1, status: "פעילה", statusClass: "bg-[#E8F7F5] text-[#12B29C]" },
  { id: 2, status: "נמחקה", statusClass: "bg-[#FCE9E7] text-[#F06C63]" },
  { id: 3, status: "לא פעילה", statusClass: "bg-[#EEF1FF] text-[#5C6CF6]" },
  { id: 4, status: "פעילה", statusClass: "bg-[#E8F7F5] text-[#12B29C]" },
  { id: 5, status: "נמחקה", statusClass: "bg-[#FCE9E7] text-[#F06C63]" },
  { id: 6, status: "לא פעילה", statusClass: "bg-[#EEF1FF] text-[#5C6CF6]" },
];

export default function EmployerAdsTable() {
  return (
    <section className="px-8 py-10">
      <div className="rounded-2xl bg-white p-4 shadow-[0_20px_50px_rgba(15,23,42,0.05)]">
        <div
          className="grid grid-cols-[1.4fr_130px_130px_140px_120px_120px_90px] items-center gap-4 border-b border-slate-100 pb-4 text-xs text-slate-500"
          dir="rtl"
        >
          <div className="text-right">שם המודעה</div>
          <div className="text-center">תאריך פרסום</div>
          <div className="text-center">תוקף מודעה</div>
          <div className="text-center">סטטוס מודעה</div>
          <div className="text-center">סוכנים</div>
          <div className="text-center">אזור</div>
          <div className="text-center">פעולות</div>
        </div>

        {rows.map((row) => (
          <div
            key={row.id}
            className="grid grid-cols-[1.4fr_130px_130px_140px_120px_120px_90px] items-center gap-4 border-b border-slate-100 py-4 text-sm text-slate-700"
            dir="rtl"
          >
            <div className="text-right font-medium">
              דרוש איש מכירות טלפוני
            </div>
            <div className="text-center text-slate-500">09/12/25</div>
            <div className="text-center text-slate-500">09/12/25</div>
            <div className="text-center">
              <span
                className={`rounded-full px-4 py-1 text-xs font-semibold ${row.statusClass}`}
              >
                {row.status}
              </span>
            </div>
            <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
              <div className="flex -space-x-2">
                <div className="h-7 w-7 rounded-full border-2 border-white bg-gradient-to-br from-[#6aa3ff] to-[#d7e5ff]" />
                <div className="h-7 w-7 rounded-full border-2 border-white bg-gradient-to-br from-[#f7b5c8] to-[#ffd1dc]" />
              </div>
              <span>108+</span>
            </div>
            <div className="flex items-center justify-center gap-2 text-slate-500">
              <Car className="h-4 w-4" />
              <span>שטח</span>
            </div>
            <div className="flex items-center justify-center gap-2">
              <button className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-400">
                <Trash2 className="h-4 w-4" />
              </button>
              <button className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-400">
                <PencilLine className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
