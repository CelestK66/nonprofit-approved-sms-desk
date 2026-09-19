export type MessageKind = "donor_receipt" | "volunteer_reminder" | "campaign_report";

type ApprovedMessage = {
  signature: string;
  template: string;
};

export const approvedMessageBook: Record<MessageKind, ApprovedMessage> = {
  donor_receipt: {
    signature: "River Food Fund",
    template: "Thank you, {{name}}. We recorded your {{amount}} gift to {{campaign}}. Receipt: {{reference}}.",
  },
  volunteer_reminder: {
    signature: "River Volunteer Team",
    template: "Hi {{name}}, your {{campaign}} shift starts {{startsAt}} at {{location}}.",
  },
  campaign_report: {
    signature: "River Campaign Desk",
    template: "{{campaign}} update: {{donorCount}} donors gave {{amountRaised}}. Thank you for making this possible.",
  },
};

export function renderApprovedMessage(
  kind: MessageKind,
  values: Record<string, string>,
): string {
  const approved = approvedMessageBook[kind];
  const content = approved.template.replace(/\{\{([A-Za-z]+)\}\}/g, (_, key: string) => {
    const value = values[key];
    if (!value) throw new Error(`Missing approved template value: ${key}`);
    return value;
  });
  return `[${approved.signature}] ${content}`;
}
