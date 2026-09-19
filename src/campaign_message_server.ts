import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { ZodError } from "zod";
import { campaignBatchSchema, sendCampaignBatch } from "./campaign_message_service.js";
import { InfraiError } from "./infrai_sms.js";

const port = Number(process.env.PORT ?? 3000);

function readJson(request: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let raw = "";
    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 64_000) reject(new Error("Request body is too large"));
    });
    request.on("end", () => {
      try { resolve(JSON.parse(raw)); } catch { reject(new Error("Request body must be JSON")); }
    });
    request.on("error", reject);
  });
}

function json(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

createServer(async (request, response) => {
  if (request.method !== "POST" || request.url !== "/campaign-messages") {
    json(response, 404, { error: "Route not found" });
    return;
  }
  try {
    const input = campaignBatchSchema.parse(await readJson(request));
    json(response, 202, await sendCampaignBatch(input));
  } catch (error) {
    if (error instanceof ZodError) {
      json(response, 400, { error: "Invalid campaign batch", issues: error.issues });
      return;
    }
    if (error instanceof InfraiError) {
      const status = error.status >= 400 && error.status < 500 ? error.status : 502;
      json(response, status, { error: error.code, message: error.message });
      return;
    }
    json(response, 400, { error: error instanceof Error ? error.message : "Request rejected" });
  }
}).listen(port, "127.0.0.1", () => {
  console.log(`Campaign message service: http://127.0.0.1:${port}`);
});
