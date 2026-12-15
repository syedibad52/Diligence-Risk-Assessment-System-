import type { RiskConfigData } from "./types";

/** Seed values for RiskConfig. The engine never reads this directly — it gets config as an argument. */
export const DEFAULT_RISK_CONFIG: RiskConfigData = {
  weights: { quality: 25, delivery: 25, financial: 20, regulatory: 15, environmental: 15 },
  thresholds: { low: 30, medium: 60 },
  expiryWarnDays: 60,
  mandatoryDocs: {
    RAW_MATERIAL: ["GST", "CIN_LICENCE", "PAN", "ISO_9001", "FACTORY_LICENCE", "ANTI_BRIBERY"],
    SPARE_PARTS: ["GST", "CIN_LICENCE", "PAN", "ISO_9001", "IATF_16949", "FACTORY_LICENCE", "ANTI_BRIBERY"],
    ELECTRONICS: ["GST", "CIN_LICENCE", "PAN", "ISO_9001", "IATF_16949", "FACTORY_LICENCE", "ANTI_BRIBERY"],
    PACKAGING: ["GST", "CIN_LICENCE", "PAN", "ISO_9001", "FACTORY_LICENCE", "ANTI_BRIBERY"],
    LOGISTICS: ["GST", "CIN_LICENCE", "PAN", "ISO_9001", "ANTI_BRIBERY"],
    SERVICES: ["GST", "CIN_LICENCE", "PAN", "ISO_9001", "ANTI_BRIBERY"],
  },
};
