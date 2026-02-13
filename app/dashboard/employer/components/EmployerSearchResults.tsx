import { Briefcase, CircleDollarSign, User } from "lucide-react";

const candidates = [
  {
    id: 1,
    name: "test10",
    tagline: "hello",
    salary: "₪2,000,000",
    experience: "פחות משנה ניסיון",
  },
  {
    id: 2,
    name: "test",
    tagline: "hello",
    salary: "₪30,000",
    experience: "פחות משנה ניסיון",
  },
  {
    id: 3,
    name: "Hadia",
    tagline: "I am an application developer",
    salary: "₪12,000",
    experience: "פחות משנה ניסיון",
  },
  {
    id: 4,
    name: "Abdul rehman",
    tagline: "i am a software engineer",
    salary: "₪30,000",
    experience: "3 שנים ניסיון",
  },
  {
    id: 5,
    name: "moin",
    tagline: "i am a skilled software engineer",
    salary: "₪300,000",
    experience: "פחות משנה ניסיון",
  },
  {
    id: 6,
    name: "test",
    tagline: "nothing",
    salary: "₪30,000",
    experience: "פחות משנה ניסיון",
  },
  {
    id: 7,
    name: "dummy",
    tagline: "nothin in about",
    salary: "₪30,000",
    experience: "פחות משנה ניסיון",
  },
  {
    id: 8,
    name: "test",
    tagline: "hwllo",
    salary: "₪20,000",
    experience: "פחות משנה ניסיון",
  },
  {
    id: 9,
    name: "helo",
    tagline: "okoko",
    salary: "₪2,000",
    experience: "פחות משנה ניסיון",
  },
  {
    id: 10,
    name: "lionel",
    tagline: "jekeo",
    salary: "₪10,101",
    experience: "פחות משנה ניסיון",
  },
  {
    id: 11,
    name: "hadia",
    tagline: "I am an application developer",
    salary: "₪4,500",
    experience: "פחות משנה ניסיון",
  },
  {
    id: 12,
    name: "Test",
    tagline: "i am a skilled software engineer",
    salary: "₪30,000",
    experience: "פחות משנה ניסיון",
  },
];

const Avatar = ({ name }: { name: string }) => {
  const initial = name.trim().charAt(0).toUpperCase() || "U";
  return (
    <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[#D5DDF7] bg-[#EEF2FF] text-xs font-semibold text-[#2B4BFF]">
      <User className="h-4 w-4" />
      <span className="sr-only">{initial}</span>
    </div>
  );
};

const Metric = ({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: "salary" | "experience";
}) => {
  const Icon = icon === "salary" ? CircleDollarSign : Briefcase;
  return (
    <div className="flex items-center gap-2 text-xs text-slate-500">
      <div className="flex h-6 w-6 items-center justify-center rounded-full border border-[#D6DDF7] text-[#7B8AF7]">
        <Icon className="h-3.5 w-3.5" />
      </div>
      <div className="text-right leading-4">
        <p className="text-[11px] text-slate-400">{label}</p>
        <p className="text-xs text-slate-600">{value}</p>
      </div>
    </div>
  );
};


export default function EmployerSearchResults() {
  return (
    <section className="px-8 py-10">
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {candidates.map((candidate) => (
          <article
            key={candidate.id}
            className="rounded-2xl bg-white p-5 shadow-[0_18px_45px_rgba(15,23,42,0.06)]"
            dir="rtl"
          >
            <div className="flex items-start justify-between flex-row-reverse">
              <div className="rounded-full bg-[#D7F7F4] px-3 py-1 text-[11px] font-semibold text-[#16B8A7]">
                מחפשת באופן פעיל
              </div>
              <Avatar name={candidate.name} />
            </div>

            <div className="mt-3 text-right">
              <p className="text-sm font-semibold text-slate-800">
                {candidate.name}
              </p>
              <p className="mt-2 text-xs text-slate-400">{candidate.tagline}</p>
            </div>

            <div className="mt-4 border-t border-[#E4E9FB] pt-4">
              <div className="flex items-center justify-between gap-3">
                <Metric label="ציפיות שכר" value={candidate.salary} icon="salary" />
                <Metric label="רמת ניסיון" value={candidate.experience} icon="experience" />
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
