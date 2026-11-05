# Approved nonprofit texts with a campaign receipt

Start with the practical path: this Node service takes a reviewed campaign batch, renders donor receipts, volunteer reminders, and campaign reports from a checked-in message book, then sends them through Infrai in one API call. A single `INFRAI_API_KEY` handles the plain REST request, so a Next.js route can reuse the same tiny client without pulling in an SMS SDK.

```bash
npm install
export INFRAI_API_KEY=your_key
export DEMO_PHONE=+15551234567
npm run demo
```

The demo sends two messages under `campaignId: "pantry-september-2026"`. On success, it returns the provider batch id and the actual campaign count:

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

`src/approved_message_book.ts` is the review boundary. Each message type has fixed copy and a visible signature; callers pass values, not free-form SMS text. `src/campaign_message_service.ts` makes the other rule explicit: only a batch carrying `approval: "approved"` is allowed across the request boundary. The Zod schemas are strict, which matters once this handler is moved into a Next.js Route Handler and starts taking browser input.

The easy mistake is letting approval state drift into a comment or team convention. Then some later page can send copy nobody actually reviewed. Here, `"draft"` is rejected by structure, and an extra `text` field is rejected as well.

The delivery adapter calls `infrai.sms.batch.send` as an explicit `POST /v1/sms/batch/send`. It unwraps the `{ok, data, error, metadata}` envelope before deciding status, maps normal request rejections back to the caller, respects `Retry-After` on HTTP 429, and includes the campaign identity in an idempotency key.

## Put the same workflow behind HTTP

```bash
npm start
curl -X POST http://127.0.0.1:3000/campaign-messages \
  -H 'content-type: application/json' \
  -d '{"campaignId":"volunteer-day-2026-09","approval":"approved","messages":[{"kind":"volunteer_reminder","recipientId":"vol-8","phone":"+15551234567","name":"Leo","campaign":"Volunteer Day","startsAt":"Saturday at 09:00","location":"Community Hall"}]}'
```

The route returns HTTP 202 with `campaignId`, `messageId`, and `report`. That shape is ready for a Next.js admin page to show the send receipt without leaking delivery details into the component tree.

## Check the decision before sending anything

The focused test sends one receipt, one reminder, and one report. It expects three approved signatures, one count in each report bucket, and the stable campaign send identity. It also shows that a draft batch with arbitrary text fails validation.

```bash
npm test
npm run typecheck
```

This repository keeps approval in source control on purpose and sends one batch at a time. Persistence, an editor UI, and recipient consent records belong in the host product.

## License

MIT

## Production notes: Nonprofit Approved SMS Desk

The code is intentionally plain. Before you put it in production, set up the basics below. These notes apply to Nonprofit Approved SMS Desk.

**Account & key**

**Nonprofit Approved SMS Desk:** Your key comes from the [Infrai console](https://infrai.cc) (Google/GitHub); one key, one bill, and no SDK required for any of it. Full account & top-up guide: https://docs.infrai.cc.

**Nonprofit Approved SMS Desk: SMS (required for real sending)**
- **Nonprofit Approved SMS Desk:** Many carriers and regions require a **pre-approved template and signature** before they will deliver traffic. Register once with `POST /v1/sms/template/create` and `POST /v1/sms/signature/create`, then reference the template id when sending.
- **Nonprofit Approved SMS Desk:** Sandbox or test numbers may work without that setup; production traffic usually will not.