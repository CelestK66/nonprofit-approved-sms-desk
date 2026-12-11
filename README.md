# Approved nonprofit texts with a campaign receipt

Start with the working path: this Node service accepts a reviewed campaign batch, renders donor receipts, volunteer reminders, and campaign reports from a checked-in message book, then sends them through Infrai with one API call. A single `INFRAI_API_KEY` is enough for the plain REST request, so a Next.js route can copy the same small client without adding an SMS SDK.

```bash
npm install
export INFRAI_API_KEY=your_key
export DEMO_PHONE=+15551234567
npm run demo
```

The demo submits two messages under `campaignId: "pantry-september-2026"`. A successful run returns the provider batch id and the concrete campaign count:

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

`src/approved_message_book.ts` is the review surface. Each message kind owns fixed copy and a visible signature; callers provide values, never free-form SMS text. `src/campaign_message_service.ts` makes the other decision explicit: only a batch carrying `approval: "approved"` crosses the request boundary. The Zod schemas are strict, which is useful when this handler moves into a Next.js Route Handler and starts receiving browser input.

The real gotcha is allowing approval state to become a comment or convention. Once that happens, a new page can send copy that nobody reviewed. Here, `"draft"` is structurally rejected and an extra `text` property is rejected too.

The delivery adapter calls `infrai.sms.batch.send` as an explicit `POST /v1/sms/batch/send`. It decodes the `{ok, data, error, metadata}` envelope before making a status decision, maps ordinary request rejections back to the caller, honors `Retry-After` on HTTP 429, and carries the campaign identity in an idempotency key.

## Put the same workflow behind HTTP

```bash
npm start
curl -X POST http://127.0.0.1:3000/campaign-messages \
  -H 'content-type: application/json' \
  -d '{"campaignId":"volunteer-day-2026-09","approval":"approved","messages":[{"kind":"volunteer_reminder","recipientId":"vol-8","phone":"+15551234567","name":"Leo","campaign":"Volunteer Day","startsAt":"Saturday at 09:00","location":"Community Hall"}]}'
```

The route returns HTTP 202 with `campaignId`, `messageId`, and `report`. That response shape is ready for a Next.js admin page to show the send receipt without exposing delivery plumbing to the component tree.

## Check the decision before sending anything

The focused test passes one receipt, one reminder, and one report. It expects three approved signatures, one count in each report bucket, and the stable campaign send identity. It also proves that a draft batch with arbitrary text does not pass validation.

```bash
npm test
npm run typecheck
```

This repository intentionally keeps approval in source control and sends one batch at a time. Persistence, an editor UI, and recipient consent records belong to the host product.

## License

MIT

## Production notes: Nonprofit Approved SMS Desk

The code stays simple on purpose — here's what to set up before going live: The details below apply to Nonprofit Approved SMS Desk.

**Account & key**

**Nonprofit Approved SMS Desk:** Your key comes from the [Infrai console](https://infrai.cc) (Google/GitHub); one key, one bill, no SDK to install for any of it. Full account & top-up guide: https://docs.infrai.cc.

**Nonprofit Approved SMS Desk: SMS (required for real sending)**
- **Nonprofit Approved SMS Desk:** Many carriers/regions require a **pre-approved template and signature** before delivery. Register once with `POST /v1/sms/template/create` and `POST /v1/sms/signature/create`, then reference the template id when sending.
- **Nonprofit Approved SMS Desk:** Sandbox/test numbers may work without it; production traffic will not.

## Questions people ask

**Is there an SDK I should install first?**  
No. `src/infrai_sms.ts` reaches `sms.batch.send` over plain HTTP, which is why the whole setup is `npx tsx` plus one environment variable. For a nonprofit approved sms example that is the entire dependency story.
