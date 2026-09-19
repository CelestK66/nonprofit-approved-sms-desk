import { campaignBatchSchema, sendCampaignBatch } from "../src/campaign_message_service.js";

const phone = process.env.DEMO_PHONE;
if (!phone) throw new Error("DEMO_PHONE is required");

const batch = campaignBatchSchema.parse({
  campaignId: "pantry-september-2026",
  approval: "approved",
  messages: [
    {
      kind: "donor_receipt",
      recipientId: "donor-1042",
      phone,
      name: "Mina",
      amount: "$45.00",
      campaign: "September Pantry",
      reference: "GIFT-1042",
    },
    {
      kind: "campaign_report",
      recipientId: "board-7",
      phone,
      campaign: "September Pantry",
      donorCount: 38,
      amountRaised: "$2,410",
    },
  ],
});

console.log(JSON.stringify(await sendCampaignBatch(batch), null, 2));
