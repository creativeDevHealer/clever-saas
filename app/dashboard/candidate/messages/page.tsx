"use client";

import SupportChat from "../../components/SupportChat";

export default function CandidateMessagesPage() {
  return (
    <div className="flex h-[calc(100vh-80px)] flex-col bg-slate-50">
      <SupportChat mode="user" />
    </div>
  );
}
