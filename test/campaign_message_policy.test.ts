import assert from "node:assert/strict";
import test from "node:test";
import { campaignBatchSchema, prepareCampaignBatch } from "../src/campaign_message_service.js";

test("an approved mixed batch uses reviewed signatures and produces a campaign report", () => {
  const input = campaignBatchSchema.parse({
    campaignId: "pantry-september-2026",
    approval: "approved",
    messages: [
      {
        kind: "donor_receipt",
        recipientId: "donor-1",
        phone: "+15551234567",
        name: "Mina",
        amount: "$45.00",
        campaign: "September Pantry",
        reference: "GIFT-1042",
      },
      {
        kind: "volunteer_reminder",
        recipientId: "volunteer-2",
        phone: "+15557654321",
        name: "Leo",
        campaign: "September Pantry",
        startsAt: "Saturday at 09:00",
        location: "Community Hall",
      },
      {
        kind: "campaign_report",
        recipientId: "board-3",
        phone: "+15559876543",
        campaign: "September Pantry",
        donorCount: 38,
        amountRaised: "$2,410",
      },
    ],
  });

  const prepared = prepareCampaignBatch(input);
  assert.equal(prepared.messages[0]?.text.startsWith("[River Food Fund]"), true);
  assert.equal(prepared.messages[1]?.text.startsWith("[River Volunteer Team]"), true);
  assert.deepEqual(prepared.report, {
    total: 3,
    byKind: { donor_receipt: 1, volunteer_reminder: 1, campaign_report: 1 },
  });
  assert.equal(prepared.idempotencyKey, "nonprofit-campaign:pantry-september-2026");
});

test("draft batches and arbitrary message text stay outside the send boundary", () => {
  const result = campaignBatchSchema.safeParse({
    campaignId: "pantry-september-2026",
    approval: "draft",
    messages: [{ kind: "campaign_report", text: "Send this now" }],
  });
  assert.equal(result.success, false);
});
