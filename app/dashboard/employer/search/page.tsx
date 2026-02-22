"use client";

import { useMemo, useState } from "react";

import EmployerDashboardShell from "../components/EmployerDashboardShell";
import EmployerSearchResults, {
  type SearchCandidateCard,
} from "../components/EmployerSearchResults";
import EmployerSearchToolbar from "../components/EmployerSearchToolbar";
import { type EmployerAgentFilter } from "../components/ads-types";

type AvailabilityFilter = "all" | "immediate" | "week" | "month";
type ExperienceFilter = "all" | "entry" | "mid" | "senior";
type SalaryFilter = "all" | "8k" | "12k" | "16k";

const initialCandidates: SearchCandidateCard[] = [
  {
    id: "pool-1",
    fullName: "Daniel Katz",
    headline: "Phone sales specialist",
    bio: "Focused on inbound lead conversion and retention upsell in B2C funnels.",
    salaryExpectation: 12000,
    yearsExperience: 3,
    availability: "immediate",
    agentType: "phone",
    fitPercent: 93,
    shortlisted: false,
  },
  {
    id: "pool-2",
    fullName: "Yael Mor",
    headline: "Field sales manager",
    bio: "Managed regional partnerships and signed enterprise contracts in retail.",
    salaryExpectation: 16000,
    yearsExperience: 6,
    availability: "week",
    agentType: "field",
    fitPercent: 86,
    shortlisted: true,
  },
  {
    id: "pool-3",
    fullName: "Ori Bar",
    headline: "Online sales closer",
    bio: "Strong demo-to-close ratios with remote outbound sales operations.",
    salaryExpectation: 14000,
    yearsExperience: 4,
    availability: "month",
    agentType: "online",
    fitPercent: 89,
    shortlisted: false,
  },
  {
    id: "pool-4",
    fullName: "Neta Amir",
    headline: "Commission-only closer",
    bio: "Specialized in high-ticket consultative sales and revenue share models.",
    salaryExpectation: 10000,
    yearsExperience: 5,
    availability: "immediate",
    agentType: "commission",
    fitPercent: 82,
    shortlisted: false,
  },
];

export default function EmployerSearchPage() {
  const [query, setQuery] = useState("");
  const [agentFilter, setAgentFilter] = useState<EmployerAgentFilter>("all");
  const [availability, setAvailability] = useState<AvailabilityFilter>("all");
  const [experience, setExperience] = useState<ExperienceFilter>("all");
  const [salary, setSalary] = useState<SalaryFilter>("all");
  const [shortlistedOnly, setShortlistedOnly] = useState(false);
  const [candidates, setCandidates] = useState(initialCandidates);

  const filteredCandidates = useMemo(() => {
    const q = query.trim().toLowerCase();

    return candidates.filter((candidate) => {
      if (agentFilter !== "all" && candidate.agentType !== agentFilter) {
        return false;
      }
      if (availability !== "all" && candidate.availability !== availability) {
        return false;
      }
      if (experience === "entry" && candidate.yearsExperience > 1) {
        return false;
      }
      if (experience === "mid" && (candidate.yearsExperience < 2 || candidate.yearsExperience > 4)) {
        return false;
      }
      if (experience === "senior" && candidate.yearsExperience < 5) {
        return false;
      }
      if (salary === "8k" && candidate.salaryExpectation < 8000) {
        return false;
      }
      if (salary === "12k" && candidate.salaryExpectation < 12000) {
        return false;
      }
      if (salary === "16k" && candidate.salaryExpectation < 16000) {
        return false;
      }
      if (shortlistedOnly && !candidate.shortlisted) {
        return false;
      }
      if (!q) {
        return true;
      }
      const haystack = `${candidate.fullName} ${candidate.headline} ${candidate.bio}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [candidates, query, agentFilter, availability, experience, salary, shortlistedOnly]);

  const toggleShortlist = (id: string) => {
    setCandidates((prev) =>
      prev.map((candidate) =>
        candidate.id === id ? { ...candidate, shortlisted: !candidate.shortlisted } : candidate,
      ),
    );
  };

  const messageCandidate = (id: string) => {
    setCandidates((prev) =>
      prev.map((candidate) =>
        candidate.id === id ? { ...candidate, shortlisted: true } : candidate,
      ),
    );
  };

  return (
    <EmployerDashboardShell
      toolbar={
        <EmployerSearchToolbar
          resultsCount={filteredCandidates.length}
          query={query}
          onQueryChange={setQuery}
          agentFilter={agentFilter}
          onAgentFilterChange={setAgentFilter}
          availability={availability}
          onAvailabilityChange={setAvailability}
          experience={experience}
          onExperienceChange={setExperience}
          salary={salary}
          onSalaryChange={setSalary}
          shortlistedOnly={shortlistedOnly}
          onShortlistedOnlyChange={setShortlistedOnly}
        />
      }
    >
      <EmployerSearchResults
        candidates={filteredCandidates}
        onToggleShortlist={toggleShortlist}
        onMessage={messageCandidate}
      />
    </EmployerDashboardShell>
  );
}
