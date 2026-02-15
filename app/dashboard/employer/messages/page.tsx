import EmployerMessagesPanel from "../components/EmployerMessagesPanel";
import EmployerMessagesToolbar from "../components/EmployerMessagesToolbar";
import EmployerDashboardShell from "../components/EmployerDashboardShell";

export default function EmployerMessagesPage() {
  return (
    <EmployerDashboardShell toolbar={<EmployerMessagesToolbar />}>
      <EmployerMessagesPanel />
    </EmployerDashboardShell>
  );
}
