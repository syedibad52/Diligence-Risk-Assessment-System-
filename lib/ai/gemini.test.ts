import { describe, it, expect, vi, beforeEach } from "vitest";

const gen = vi.fn();
vi.mock("@google/generative-ai", () => ({
  SchemaType: { OBJECT: "OBJECT", STRING: "STRING", ARRAY: "ARRAY" },
  GoogleGenerativeAI: class {
    getGenerativeModel() {
      return { generateContent: gen };
    }
  },
}));

import { generateExplanation, fallbackSummary, parseAiJson, type AiInput } from "./gemini";

const input: AiInput = {
  supplierName: "Acme Auto",
  category: "Castings",
  level: "HIGH",
  score: 72,
  knockOuts: [{ code: "NO_ISO", reason: "Missing ISO 9001" }],
  factors: [
    { category: "Quality", factor: "Defect rate", points: 12, reason: "High PPM" },
    { category: "Financial", factor: "Debt", points: 5, reason: "Leverage" },
    { category: "Delivery", factor: "OTD", points: 0, reason: "ok" },
  ],
  missingDocs: ["GST certificate"],
  siteNotes: "Saw children on the floor",
};

beforeEach(() => {
  gen.mockReset();
  process.env.GEMINI_API_KEY = "k";
});

describe("fallbackSummary", () => {
  it("builds template from knock-outs and top factors", () => {
    const o = fallbackSummary(input);
    expect(o.source).toBe("fallback");
    expect(o.summary).toContain("Missing ISO 9001");
    expect(o.summary).toContain("Defect rate");
    expect(o.summary).not.toContain("OTD");
    expect(o.noteFlags).toEqual([]);
    expect(o.conditions).toContain("Provide GST certificate");
  });
});

describe("parseAiJson", () => {
  it("accepts valid JSON, strips fences, normalises severity", () => {
    const r = parseAiJson(
      '```json\n{"summary":"s","recommendation":"r","conditions":["a",1],"noteFlags":[{"text":"t","category":"c","severity":"high"},{"text":"x","category":"c","severity":"bogus"},{"nope":1}]}\n```',
    );
    expect(r?.conditions).toEqual(["a"]);
    expect(r?.noteFlags.map((f) => f.severity)).toEqual(["HIGH", "MEDIUM"]);
  });
  it("rejects bad JSON / missing fields", () => {
    expect(parseAiJson("nope")).toBeNull();
    expect(parseAiJson('{"summary":"","recommendation":"r"}')).toBeNull();
    expect(parseAiJson('{"summary":"s"}')).toBeNull();
  });
});

describe("generateExplanation", () => {
  it("falls back without API key", async () => {
    delete process.env.GEMINI_API_KEY;
    expect((await generateExplanation(input)).source).toBe("fallback");
    expect(gen).not.toHaveBeenCalled();
  });
  it("returns gemini output", async () => {
    gen.mockResolvedValue({
      response: { text: () => '{"summary":"s","recommendation":"r","conditions":[],"noteFlags":[]}' },
    });
    const o = await generateExplanation(input);
    expect(o.source).toBe("gemini");
    expect(o.summary).toBe("s");
  });
  it("falls back on error and bad JSON", async () => {
    gen.mockRejectedValueOnce(new Error("boom"));
    expect((await generateExplanation(input)).source).toBe("fallback");
    gen.mockResolvedValueOnce({ response: { text: () => "garbage" } });
    expect((await generateExplanation(input)).source).toBe("fallback");
  });
  it("falls back on timeout", async () => {
    vi.useFakeTimers();
    gen.mockReturnValue(new Promise(() => {}));
    const p = generateExplanation(input);
    await vi.advanceTimersByTimeAsync(8100);
    expect((await p).source).toBe("fallback");
    vi.useRealTimers();
  });
});
