"use client";

import { useMemo, useState } from "react";

import EmployerCandidatesTable, {
  type EmployerCandidateRow,
  type EmployerCandidateStage,
} from "../components/EmployerCandidatesTable";
import EmployerCandidatesToolbar from "../components/EmployerCandidatesToolbar";
import EmployerDashboardShell from "../components/EmployerDashboardShell";
import { type EmployerAgentFilter } from "../components/ads-types";

type CandidateSort = "match" | "recent" | "name";
type CandidateStageFilter = "all" | "new" | "contacted" | "interview" | "hired";

const initialRows: EmployerCandidateRow[] = [
  {
    id: "cand-1",
    fullName: "Ariela Cohen",
    targetRole: "Senior phone sales",
    postedFor: "Inbound Phone Sales Specialist",
    fitPercent: 92,
    stage: "new",
    lastActivity: "Today 10:15",
    agentType: "phone",
  },
  {
    id: "cand-2",
    fullName: "Noam Levi",
    targetRole: "Field sales",
    postedFor: "Field Sales Representative",
    fitPercent: 84,
    stage: "contacted",
    lastActivity: "Today 09:05",
    agentType: "field",
  },
  {
    id: "cand-3",
    fullName: "Maya Ben Haim",
    targetRole: "Online closer",
    postedFor: "Online Sales Agent (B2C)",
    fitPercent: 88,
    stage: "interview",
    lastActivity: "Yesterday 16:44",
    agentType: "online",
  },
  {
    id: "cand-4",
    fullName: "Yaron Azaria",
    targetRole: "In-person sales",
    postedFor: "Frontal Sales Team Lead",
    fitPercent: 79,
    stage: "hired",
    lastActivity: "Yesterday 12:20",
    agentType: "front",
  },
];

const stageOrder: EmployerCandidateStage[] = ["new", "contacted", "interview", "hired"];

export default function EmployerCandidatesPage() {
  const [rows, setRows] = useState(initialRows);
  const [searchValue, setSearchValue] = useState("");
  const [sortValue, setSortValue] = useState<CandidateSort>("match");
  const [stageFilter, setStageFilter] = useState<CandidateStageFilter>("all");
  const [agentFilter, setAgentFilter] = useState<EmployerAgentFilter>("all");

  const stats = useMemo(
    () => ({
      total: rows.length,
      newCount: rows.filter((row) => row.stage === "new").length,
    }),
    [rows],
  );

  const filteredRows = useMemo(() => {
    const q = searchValue.trim().toLowerCase();
    const filtered = rows.filter((row) => {
      if (stageFilter !== "all" && row.stage !== stageFilter) {
        return false;
      }
      if (agentFilter !== "all" && row.agentType !== agentFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      const haystack = `${row.fullName} ${row.targetRole} ${row.postedFor}`.toLowerCase();
      return haystack.includes(q);
    });

    return [...filtered].sort((a, b) => {
      if (sortValue === "name") {
        return a.fullName.localeCompare(b.fullName);
      }
      if (sortValue === "recent") {
        return b.lastActivity.localeCompare(a.lastActivity);
      }
      return b.fitPercent - a.fitPercent;
    });
  }, [rows, searchValue, sortValue, stageFilter, agentFilter]);

  const advanceStage = (id: string) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== id) {
          return row;
        }
        const currentIndex = stageOrder.indexOf(row.stage);
        if (currentIndex === stageOrder.length - 1) {
          return row;
        }
        return {
          ...row,
          stage: stageOrder[currentIndex + 1],
          lastActivity: "Just now",
        };
      }),
    );
  };

  const messageCandidate = (id: string) => {
    setRows((prev) =>
      prev.map((row) =>
        row.id === id ? { ...row, lastActivity: "Message sent now" } : row,
      ),
    );
  };

  return (
    <EmployerDashboardShell
      toolbar={
        <EmployerCandidatesToolbar
          searchValue={searchValue}
          onSearchChange={setSearchValue}
          sortValue={sortValue}
          onSortChange={setSortValue}
          stageFilter={stageFilter}
          onStageFilterChange={setStageFilter}
          agentFilter={agentFilter}
          onAgentFilterChange={setAgentFilter}
          stats={stats}
        />
      }
    >
      <EmployerCandidatesTable
        rows={filteredRows}
        onAdvanceStage={advanceStage}
        onMessage={messageCandidate}
      />
    </EmployerDashboardShell>
  );
}
