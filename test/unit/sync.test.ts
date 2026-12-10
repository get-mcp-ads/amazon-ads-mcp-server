/**
 * Behaviour synchronized from the getmcpads gateway at revision c1b22d03:
 * refusals and rate limits on confirmed changes, the Sponsored Products
 * campaign archive request, Sponsored Brands v3 replies and KENP columns.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { acknowledged } from "../../src/amazon/native-management.js";
import { reportConfiguration } from "../../src/amazon/reports.js";
import { data, mockAmazon, mutations, reply, toolkit } from "./helpers.js";

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
const accountId = "123";
const payload = { name: "Test", budget: 5, budgetType: "daily", state: "paused", tactic: "T00020" };

async function confirmed(status: number, body: unknown, headers: Record<string, string> = {}) {
  const get = toolkit();
  mockAmazon(() => reply([{ code: "SUCCESS", campaignId: 7 }], 207));
  const preview = data(await get("create_sd_campaign").handler({ accountId, payload }));
  mockAmazon(() => reply(body, status, headers));
  return get("create_sd_campaign").handler({ accountId, payload, confirm: true, previewToken: preview.previewToken });
}

describe("refusals of a confirmed change", () => {
  it("returns Amazon's own reason for a refused write as a conclusive refusal", async () => {
    const r = await confirmed(400, { code: "INVALID_ARGUMENT", details: "Sponsored Display is not available for this profile." });
    expect(r.isError).toBe(true);
    expect(data(r)).toMatchObject({ applied: false, outcome: "rejected", httpStatus: 400, code: "INVALID_ARGUMENT", retrySafe: false });
    expect(data(r).error).toContain("Sponsored Display is not available for this profile.");
  });

  it("turns a 429 into a time to send it again, nothing applied", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-18T19:30:00.000Z"));
    const r = await confirmed(429, { code: "THROTTLED" }, { "retry-after": "20" });
    expect(r.isError).toBe(true);
    expect(data(r)).toMatchObject({ applied: false, outcome: "rate_limited", retryAt: "2026-11-18T19:30:20.000Z", retrySafe: true });
  });

  it("keeps a server error uncertain, and a read refusal an ordinary error", async () => {
    await expect(confirmed(500, { code: "INTERNAL_ERROR" })).rejects.toThrow("HTTP 500");
    mockAmazon(() => reply({ code: "INVALID_ARGUMENT" }, 400));
    await expect(toolkit()("get_campaigns").handler({ accountId })).rejects.toThrow("HTTP 400");
  });
});

describe("Sponsored Products campaign archive", () => {
  it("archives through Amazon's own archive request, never a PUT", async () => {
    const { calls } = mockAmazon(call => call.path.endsWith("/sp/campaigns/list")
      ? reply({ campaigns: [{ campaignId: "7", name: "Test", state: "PAUSED", startDate: "2026-11-25" }] })
      : reply({ campaigns: { success: [{ campaignId: "7", index: 0 }], error: [] } }, 207));
    const get = toolkit();
    const preview = data(await get("update_campaign").handler({ accountId, campaignId: "7", state: "ARCHIVED" }));
    expect(preview.change.operation).toBe("archive_campaign");
    expect(mutations(calls)).toHaveLength(0);
    const done = data(await get("update_campaign").handler({ accountId, campaignId: "7", state: "ARCHIVED", confirm: true, previewToken: preview.previewToken }));
    expect(done).toMatchObject({ applied: true, entityId: "7" });
    const archive = calls.find(c => c.path.endsWith("/sp/campaigns/delete"))!;
    expect(archive.body).toEqual({ campaignIdFilter: { include: ["7"] } });
    expect(calls.some(c => c.method === "PUT")).toBe(false);
  });

  it("refuses an archive mixed with other changes", async () => {
    mockAmazon(() => reply({ campaigns: [{ campaignId: "7", name: "Test", state: "PAUSED", startDate: "2026-11-25" }] }));
    await expect(toolkit()("update_campaign").handler({ accountId, campaignId: "7", state: "ARCHIVED", name: "Other" })).rejects.toThrow("Archive the campaign alone");
  });
});

describe("Amazon acknowledgements", () => {
  it("reads the Sponsored Brands v3 create and update replies", () => {
    expect(acknowledged({ createTargetSuccessResults: [{ targetId: "151476299837245", targetRequestIndex: 0 }], createTargetErrorResults: [] }, "targets", "targetId")).toBe("151476299837245");
    expect(acknowledged({ updateTargetSuccessResults: [{ targetId: "151476299837245" }], updateTargetErrorResults: [] }, "targets", "targetId")).toBe("151476299837245");
  });
  it("never reports a reply with an error, or with several results, as one success", () => {
    expect(acknowledged({ createTargetSuccessResults: [], createTargetErrorResults: [{ code: "INVALID_ARGUMENT" }] }, "targets", "targetId")).toBeNull();
    expect(acknowledged({ createTargetSuccessResults: [{ targetId: "1" }, { targetId: "2" }], createTargetErrorResults: [] }, "targets", "targetId")).toBeNull();
  });
  it("still reads the older shapes", () => {
    expect(acknowledged([{ code: "SUCCESS", keywordId: "9" }], "keywords", "keywordId")).toBe("9");
    expect(acknowledged({ campaigns: { success: [{ campaignId: "7" }], error: [] } }, "campaigns", "campaignId")).toBe("7");
  });
});

describe("KENP report columns", () => {
  it("requests pages read and estimated royalties with the right family names", () => {
    expect(reportConfiguration("spPlacements", "7", "DAILY").columns).toEqual(expect.arrayContaining(["kindleEditionNormalizedPagesRead14d", "kindleEditionNormalizedPagesRoyalties14d", "sales7d"]));
    expect(reportConfiguration("sbAds", "14", "SUMMARY").columns).toContain("kindleEditionNormalizedPagesRoyalties14d");
    expect(reportConfiguration("sdAdvertisedProduct", "14", "SUMMARY").columns).toEqual(expect.arrayContaining(["kindleEditionNormalizedPagesReadFromClicks", "kindleEditionNormalizedPagesRoyaltiesFromClicks"]));
    expect(reportConfiguration("sdCampaigns", "14", "SUMMARY").columns).not.toContain("kindleEditionNormalizedPagesRead14d");
  });
});
