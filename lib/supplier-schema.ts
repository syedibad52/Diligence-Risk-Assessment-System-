import { z } from "zod";
import { validateGstin } from "@/lib/validators/gstin";
import { validatePan } from "@/lib/validators/pan";
import { validateCin } from "@/lib/validators/cin";

export const CATEGORIES = ["RAW_MATERIAL", "SPARE_PARTS", "ELECTRONICS", "PACKAGING", "LOGISTICS", "SERVICES"] as const;
export const CATEGORY_LABEL: Record<(typeof CATEGORIES)[number], string> = {
  RAW_MATERIAL: "Raw material",
  SPARE_PARTS: "Spare parts",
  ELECTRONICS: "Electronics",
  PACKAGING: "Packaging",
  LOGISTICS: "Logistics",
  SERVICES: "Services",
};

const optionalNumber = z.preprocess(
  (v) => (v === "" || v == null ? undefined : v),
  z.coerce.number().nonnegative("Must be zero or more").optional(),
);

export const supplierSchema = z
  .object({
    name: z.string().trim().min(2, "Company name is required"),
    contactPerson: z.string().trim().min(2, "Contact person is required"),
    email: z.string().trim().toLowerCase().email("Enter a valid email"),
    phone: z.string().trim().regex(/^(\+91[\s-]?)?[6-9]\d{9}$/, "Enter a 10-digit Indian mobile number"),
    cin: z.string().trim().toUpperCase(),
    gstin: z.string().trim().toUpperCase(),
    pan: z.string().trim().toUpperCase(),
    udyam: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/, "Udyam format: UDYAM-MH-00-0000000")
      .optional()
      .or(z.literal("").transform(() => undefined)),
    category: z.enum(CATEGORIES, { error: "Select a business category" }),
    city: z.string().trim().min(2, "City is required"),
    state: z.string().trim().min(2, "State is required"),
    country: z.string().trim().min(2).default("India"),
    yearsInBusiness: z.coerce.number().int("Whole years only").min(0).max(200),
    annualTurnover: optionalNumber,
    plannedAnnualSpend: optionalNumber,
    singleSource: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
  })
  .superRefine((d, ctx) => {
    const pan = validatePan(d.pan);
    if (!pan.valid) ctx.addIssue({ code: "custom", path: ["pan"], message: pan.error });
    const cin = validateCin(d.cin);
    if (!cin.valid) ctx.addIssue({ code: "custom", path: ["cin"], message: cin.error });
    const gst = validateGstin(d.gstin, { state: d.state, pan: pan.valid ? d.pan : undefined });
    if (!gst.valid) ctx.addIssue({ code: "custom", path: ["gstin"], message: gst.error });
  });

export type SupplierInput = z.infer<typeof supplierSchema>;
