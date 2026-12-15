import { Badge } from "@/components/ui/badge";

const RISK: Record<string, string> = {
  LOW: "bg-green-100 text-green-800",
  MEDIUM: "bg-amber-100 text-amber-800",
  HIGH: "bg-red-100 text-red-800",
};
const STATUS_LABEL: Record<string, string> = {
  DRAFT: "Draft",
  PENDING_REVIEW: "Pending review",
  DOCS_REQUESTED: "Docs requested",
  PENDING_L2: "Pending L2",
  APPROVED: "Approved",
  CONDITIONAL: "Approved with conditions",
  REJECTED: "Rejected",
};

export function RiskBadge({ level }: { level: string | null }) {
  if (!level) return <Badge variant="outline">Not assessed</Badge>;
  return <Badge className={RISK[level]}>{level[0] + level.slice(1).toLowerCase()}</Badge>;
}

export function StatusBadge({ status }: { status: string }) {
  return <Badge variant="secondary">{STATUS_LABEL[status] ?? status}</Badge>;
}
