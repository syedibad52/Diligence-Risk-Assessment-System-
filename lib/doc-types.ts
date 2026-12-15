export const DOC_TYPES = [
  "GST", "CIN_LICENCE", "PAN", "UDYAM", "FACTORY_LICENCE", "ISO_9001", "IATF_16949",
  "ISO_14001", "ISO_27001_TISAX", "BCP", "SUBSTANCES_DECLARATION", "ANTI_BRIBERY",
] as const;
export type DocType = (typeof DOC_TYPES)[number];

export const DOC_LABEL: Record<DocType, string> = {
  GST: "GST registration",
  CIN_LICENCE: "CIN / business licence",
  PAN: "PAN",
  UDYAM: "Udyam registration",
  FACTORY_LICENCE: "Factory licence",
  ISO_9001: "ISO 9001",
  IATF_16949: "IATF 16949",
  ISO_14001: "ISO 14001",
  ISO_27001_TISAX: "ISO 27001 / TISAX",
  BCP: "Business continuity plan (BCP)",
  SUBSTANCES_DECLARATION: "Substances-of-concern declaration",
  ANTI_BRIBERY: "Anti-bribery declaration",
};

/** Documents that carry an expiry date (certificates / licences). */
export const EXPIRING_DOCS: DocType[] = ["FACTORY_LICENCE", "ISO_9001", "IATF_16949", "ISO_14001", "ISO_27001_TISAX", "UDYAM"];
