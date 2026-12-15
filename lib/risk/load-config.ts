import { db } from "@/lib/db";
import { DEFAULT_RISK_CONFIG } from "./defaults";
import type { RiskConfigData } from "./types";

/** Reads the risk policy from the DB; falls back to defaults only if the row has not been seeded yet. */
export async function loadRiskConfig(): Promise<RiskConfigData> {
  const row = await db.riskConfig.findUnique({ where: { id: "default" } });
  if (!row) return DEFAULT_RISK_CONFIG;
  return {
    weights: row.weights as RiskConfigData["weights"],
    thresholds: row.thresholds as RiskConfigData["thresholds"],
    mandatoryDocs: row.mandatoryDocs as RiskConfigData["mandatoryDocs"],
    expiryWarnDays: row.expiryWarnDays,
  };
}
