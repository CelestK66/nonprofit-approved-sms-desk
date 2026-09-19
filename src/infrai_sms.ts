export type Envelope = {
  ok: boolean;
  data?: unknown;
  error?: { code?: string; message?: string; hint?: string };
  metadata?: Record<string, unknown>;
};

export class InfraiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly detail: Envelope["error"];

  constructor(
    code: string,
    status: number,
    detail: Envelope["error"],
  ) {
    super(detail?.message ?? detail?.hint ?? code);
    this.code = code;
    this.status = status;
    this.detail = detail;
  }
}

export type SmsMessage = { to: string; text: string };
export type BatchReply = { message_id: string };

const BASE_URL = "https://api.infrai.cc";

const wait = (milliseconds: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

function backoff(response: Response, attempt: number): number {
  const retryAfter = response.headers.get("retry-after");
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds)) return Math.max(0, seconds * 1_000);
    const until = Date.parse(retryAfter) - Date.now();
    if (until > 0) return until;
  }
  return 250 * 2 ** attempt;
}

export function createInfraiSms(apiKey = process.env.INFRAI_API_KEY) {
  if (!apiKey) throw new Error("INFRAI_API_KEY is required");

  async function send(messages: SmsMessage[], idempotencyKey: string): Promise<BatchReply> {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const response = await fetch(`${BASE_URL}/v1/sms/batch/send`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({ messages, idempotency_key: idempotencyKey }),
      });
      const envelope = (await response.json()) as Envelope;
      if (!envelope.ok) {
        if (response.status === 429 && attempt < 3) {
          await wait(backoff(response, attempt));
          continue;
        }
        throw new InfraiError(
          envelope.error?.code ?? "REQUEST_REJECTED",
          response.status,
          envelope.error,
        );
      }
      if (response.status >= 500) throw new Error(`Transport response: HTTP ${response.status}`);
      if (!envelope.data) throw new Error("Response data is required");
      return envelope.data as BatchReply;
    }
    throw new Error("Retry budget exhausted");
  }

  return { sms: { batch: { send } } };
}
