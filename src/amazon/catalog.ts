/** Copyright 2026 GetMCPAds. SPDX-License-Identifier: Apache-2.0 */
export const AMAZON_REPORT_CATALOG = {
  metrics: [
    ...[
      "impressions",
      "clicks",
      "cost",
      "purchases",
      "sales",
      "purchasesClicks",
      "salesClicks",
      ...[1, 7, 14, 30].flatMap((days) => [`purchases${days}d`, `sales${days}d`]),
    ].map((key) => ({
      key,
      description:
        "Native Amazon report field. Availability depends on report type: purchasesXd/salesXd are Sponsored Products click windows; unsuffixed purchases/sales and purchasesClicks/salesClicks retain Brands/Display native attribution. Cost and sales use profile currency.",
    })),
    {
      key: "kindleEditionNormalizedPagesRead14d",
      description:
        "Kindle Edition Normalized Pages (KENP) read within 14 days of an ad click, for books in Kindle Unlimited and Kindle Owners' Lending Library. Sponsored Products and Brands only; always a 14-day click window whatever the purchase window. Zero for advertisers without Kindle books.",
    },
    {
      key: "kindleEditionNormalizedPagesRoyalties14d",
      description:
        "Estimated royalties from KENP read within 14 days of an ad click, in profile currency. Amazon's estimate, separate from sales: add it to sales only when the user asks for total ad-attributed revenue. Sponsored Products and Brands only.",
    },
    {
      key: "kindleEditionNormalizedPagesReadFromClicks",
      description: "Kindle Edition Normalized Pages (KENP) read within 14 days of a Sponsored Display ad click. Zero for advertisers without Kindle books.",
    },
    {
      key: "kindleEditionNormalizedPagesRoyaltiesFromClicks",
      description: "Estimated royalties from KENP read within 14 days of a Sponsored Display ad click, in profile currency. Amazon's estimate, separate from sales.",
    },
  ],
  dimensions: [
    "campaignId",
    "adGroupId",
    "adId",
    "date",
    "placementClassification",
    "searchTerm",
    "keywordId",
    "advertisedAsin",
    "advertisedSku",
    "promotedAsin",
    "promotedSku",
  ].map((key) => ({
    key,
    description:
      "Native grouping field, available only in compatible report types. Date is present in DAILY reports; SUMMARY covers the requested range. ASINs identify products, not uploaded creative assets.",
  })),
};
