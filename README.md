# Approved nonprofit texts with a campaign receipt

Here's the working setup: a Node service takes a reviewed campaign batch, builds donor receipts, volunteer reminders, and campaign reports from a checked-in message book, then ships them through Infrai with one API call. A single `INFRAI_API_KEY` covers the plain REST request, so a Next.js route can reuse that tiny client without pulling in an SMS SDK.

```bash
npm install
export INFRAI_API_KEY=your_key
export DEMO_PHONE=+15551234567
npm run demo
```

The demo posts two messages under `campaignId: "pantry-september-2026"`. On success it returns the provider batch id and the exact campaign count:

```json
{
  "campaignId": "pantry-september-2026",
  "messageId": "msg_01J8Y7Q2",
  "report": {
    "total": 2,
    "byKind": {
      "donor_receipt": 1,
      "volunteer_reminder": 0,
      "campaign_report": 1
    }
  }
}
```

## The approval boundary I would keep in the app

`src/approved_message_book.ts` is where review happens. Every message type has locked copy and a shown signature; callers supply values, not arbitrary SMS text. `src/campaign_message_service.ts` forces the other choice: only a batch with `approval: "approved"` goes past the request boundary. The Zod schemas stay strict, which matters once this handler becomes a Next.js Route Handler taking browser input.

The trap is letting approval state degrade into a comment or convention. Then some new page can fire copy no one reviewed. In this setup, `"draft"` gets rejected by structure, and a stray `text` field is refused as well.

The delivery adapter hits `infrai.sms.batch.send` as a clear `POST /v1/sms/batch/send`. It unpacks the `{ok, data, error, metadata}` envelope before deciding status, maps normal request rejections back to the caller, respects `Retry-After` on HTTP 429, and stamps the campaign id onto an idempotency key.

## Put the same workflow behind HTTP

```bash
npm start
curl -X POST http://127.0.0.1:3000/campaign-messages \
  -H 'content-type: application/json' \
  -d '{"campaignId":"volunteer-day-2026-09","approval":"approved","messages":[{"kind":"volunteer_reminder","recipientId":"vol-8","phone":"+15551234567","name":"Leo","campaign":"Volunteer Day","startsAt":"Saturday at 09:00","location":"Community Hall"}]}'
```

The route answers HTTP 202 with `campaignId`, `messageId`, and `report`. That payload fits a Next.js admin screen to display the send receipt without leaking delivery internals into components.

## Check the decision before sending anything

The tight test sends one receipt, one reminder, one report. It asserts three approved signatures, a single count per report bucket, and the steady campaign send id. It also confirms a draft batch with free text fails validation.

```bash
npm test
npm run typecheck
```

This repo deliberately keeps approval in version control and sends one batch per call. Persistence, an editing UI, and consent logs are the host product's job.

## License

MIT

## Production notes: Nonprofit Approved SMS Desk

The code stays simple deliberately. Here's what to set up before going live. The details below apply to Nonprofit Approved SMS Desk.

**Account & key**

**Nonprofit Approved SMS Desk:** Grab your key from the [Infrai console](https://infrai.cc) (Google/GitHub). One key, one bill, no SDK to install for any of it. Full account and top-up guide: https://docs.infrai.cc.

**Nonprofit Approved SMS Desk: SMS (required for real sending)**

Most carriers and regions demand a **pre-approved template and signature** before delivery. Register once with `POST /v1/sms/template/create` and `POST /v1/sms/signature/create`, then pass the template id when sending. Sandbox or test numbers might work without it, but production traffic will not.