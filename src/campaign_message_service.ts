import { z } from "zod";
import { renderApprovedMessage, type MessageKind } from "./approved_message_book.js";
import { createInfraiSms } from "./infrai_sms.js";

const phone = z.string().regex(/^\+[1-9]\d{7,14}$/);
const common = { recipientId: z.string().trim().min(1).max(64), phone };

export const campaignBatchSchema = z.object({
  campaignId: z.string().trim().min(1).max(64),
  approval: z.literal("approved"),
  messages: z.array(z.discriminatedUnion("kind", [
    z.object({
      ...common,
      kind: z.literal("donor_receipt"),
      name: z.string().trim().min(1).max(80),
      amount: z.string().trim().min(1).max(32),
      campaign: z.string().trim().min(1).max(100),
      reference: z.string().trim().min(1).max(64),
    }).strict(),
    z.object({
      ...common,
      kind: z.literal("volunteer_reminder"),
      name: z.string().trim().min(1).max(80),
      campaign: z.string().trim().min(1).max(100),
      startsAt: z.string().trim().min(1).max(80),
      location: z.string().trim().min(1).max(120),
    }).strict(),
    z.object({
      ...common,
      kind: z.literal("campaign_report"),
      campaign: z.string().trim().min(1).max(100),
      donorCount: z.number().int().nonnegative(),
      amountRaised: z.string().trim().min(1).max(32),
    }).strict(),
  ])).min(1).max(100),
}).strict();

export type CampaignBatch = z.infer<typeof campaignBatchSchema>;
export type PreparedBatch = {
  campaignId: string;
  idempotencyKey: string;
  messages: Array<{ recipientId: string; kind: MessageKind; to: string; text: string }>;
  report: { total: number; byKind: Record<MessageKind, number> };
};

export function prepareCampaignBatch(input: CampaignBatch): PreparedBatch {
  const byKind: Record<MessageKind, number> = {
    donor_receipt: 0,
    volunteer_reminder: 0,
    campaign_report: 0,
  };
  const messages = input.messages.map((message) => {
    byKind[message.kind] += 1;
    const values = Object.fromEntries(
      Object.entries(message).map(([key, value]) => [key, String(value)]),
    );
    return {
      recipientId: message.recipientId,
      kind: message.kind,
      to: message.phone,
      text: renderApprovedMessage(message.kind, values),
    };
  });
  return {
    campaignId: input.campaignId,
    idempotencyKey: `nonprofit-campaign:${input.campaignId}`,
    messages,
    report: { total: messages.length, byKind },
  };
}

export async function sendCampaignBatch(input: CampaignBatch) {
  const prepared = prepareCampaignBatch(input);
  const infrai = createInfraiSms();
  const delivery = await infrai.sms.batch.send(
    prepared.messages.map(({ to, text }) => ({ to, text })),
    prepared.idempotencyKey,
  );
  return {
    campaignId: prepared.campaignId,
    messageId: delivery.message_id,
    report: prepared.report,
  };
}
