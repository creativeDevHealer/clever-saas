import { Phone, User } from "lucide-react";

const rows = [
  {
    id: 1,
    candidate: "איזדורה",
    candidateIcon: "user",
    ad: "סוכן טלפוני למכירות קורסים",
    date: "1/27/26",
    match: "74%",
    status: "Connected",
    agents: ["סוכן טלפוני", "סוכן פרונטלי", "סוכן פרונטלי משולב"],
  },
  {
    id: 2,
    candidate: "candidate+1",
    candidateIcon: "smile",
    ad: "סוכן טלפוני למכירות קורסים",
    date: "1/28/26",
    match: "64%",
    status: "Connected",
    agents: [
      "סוכן פרונטלי משולב טלפוני, סוכן פרונטלי",
      "סוכן שטח, מנהל, סוכן פלו מכירה",
    ],
  },
  {
    id: 3,
    candidate: "טט",
    candidateIcon: "user",
    ad: "דרוש סוכן מכירות טלפוני לשדרוג רכישות קיימות",
    date: "2/01/26",
    match: "79%",
    status: "Connected",
    agents: ["סוכן טלפוני, סוכן פרונטלי, מנהל"],
  },
  {
    id: 4,
    candidate: "טט",
    candidateIcon: "user",
    ad: "דרוש יועץ הכשרות טלפוני לנהל תהליכי מכירה מול מתעניינים",
    date: "2/01/26",
    match: "76%",
    status: "Connected",
    agents: ["סוכן טלפוני, סוכן פרונטלי, סוכן פרונטלי משולב"],
  },
  {
    id: 5,
    candidate: "טט",
    candidateIcon: "user",
    ad: "דרושים יועצי השמה לנהל תהליכי מכירה טלפוניים ופרונטליים",
    date: "2/01/26",
    match: "78%",
    status: "Connected",
    agents: ["סוכן טלפוני, סוכן פרונטלי, סוכן פרונטלי משולב"],
  },
  {
    id: 6,
    candidate: "טט",
    candidateIcon: "user",
    ad: "דרוש סוכן מכירות טלפוני לשדרוג רכישות קיימות",
    date: "2/01/26",
    match: "82%",
    status: "Connected",
    agents: ["סוכן טלפוני, סוכן פרונטלי, סוכן פרונטלי משולב"],
  },
  {
    id: 7,
    candidate: "טט",
    candidateIcon: "user",
    ad: "דרוש יועץ הכשרות טלפוני לנהל תהליכי מכירה מול מתעניינים",
    date: "2/01/26",
    match: "83%",
    status: "Connected",
    agents: ["סוכן טלפוני"],
  },
  {
    id: 8,
    candidate: "טט",
    candidateIcon: "user",
    ad: "דרוש סוכן מכירות טלפוני לשדרוג רכישות קיימות",
    date: "2/02/26",
    match: "77%",
    status: "Connected",
    agents: ["סוכן טלפוני, סוכן פרונטלי, סוכן שטח, מנהל"],
  },
];

const CandidateAvatar = ({ type }: { type: string }) => {
  if (type === "smile") {
    return (
      <div className="flex h-7 w-7 items-center justify-center rounded-full border border-[#C9D2F5] bg-white text-[10px] text-slate-500">
        🙂
      </div>
    );
  }

  return (
    <div className="flex h-7 w-7 items-center justify-center rounded-full border border-[#C9D2F5] bg-gradient-to-br from-[#e8eeff] to-[#cad5ff]">
      <User className="h-3.5 w-3.5 text-[#2b56ff]" />
    </div>
  );
};

export default function EmployerCandidatesTable() {
  return (
    <section className="px-8 py-10">
      <div className="rounded-2xl bg-white shadow-[0_20px_50px_rgba(15,23,42,0.05)]">
        <div
          className="grid grid-cols-[140px_240px_140px_110px_120px_1.2fr] items-center gap-6 border-b border-[#D9E0F7] px-6 py-4 text-xs text-slate-500"
          dir="rtl"
        >
          <div className="text-right">שם המועמד</div>
          <div className="text-right">שם המודעה</div>
          <div className="text-center">תאריך פרסום</div>
          <div className="text-center">אחוז התאמה</div>
          <div className="text-center">סטטוס</div>
          <div className="text-right">סוג סוכן</div>
        </div>

        {rows.map((row) => (
          <div
            key={row.id}
            className="grid grid-cols-[140px_240px_140px_110px_120px_1.2fr] items-center gap-6 border-b border-[#D9E0F7] px-6 py-5 text-sm text-slate-700"
            dir="rtl"
          >
            <div className="flex items-center justify-start gap-2">
              <CandidateAvatar type={row.candidateIcon} />
              <span>{row.candidate}</span>
            </div>
            <div className="text-right text-slate-600">{row.ad}</div>
            <div className="text-center text-slate-500">{row.date}</div>
            <div className="text-center font-semibold text-[#14B8A6]">
              {row.match}
            </div>
            <div className="text-center">
              <span className="rounded-full bg-[#CFF9F7] px-4 py-1 text-xs font-semibold text-[#14B8A6]">
                {row.status}
              </span>
            </div>
            <div className="text-right text-xs text-slate-600">
              {row.agents.map((agent, index) => (
                <p key={`${row.id}-agent-${index}`} className="leading-5">
                  {agent}
                  {index === 0 ? (
                    <Phone className="ml-2 inline-block h-3.5 w-3.5 text-slate-400" />
                  ) : null}
                </p>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
