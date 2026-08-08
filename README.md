# IndiaMART Automation CRM — MERN Starter

Production-style starter for:

- IndiaMART Push Webhook
- MongoDB Lead Management
- Round-robin Sales Assignment
- WhatsApp Cloud API outbound templates
- WhatsApp inbound/status webhook
- SMS trigger with mock mode or provider API
- Automation Rules
- BullMQ + Redis delayed jobs
- React/Vite dashboard

## Architecture

IndiaMART Push API
→ `POST /api/webhooks/indiamart`
→ Lead upsert / duplicate protection
→ BullMQ automation queue
→ auto-assign sales executive
→ WhatsApp approved template
→ delayed follow-up
→ WhatsApp webhook updates messages/replies
→ React dashboard

## Workflow

IndiaMART enquiry
-> Push API
-> MERN CRM
-> duplicate check
-> new lead
-> auto-assign salesman
-> WhatsApp message and SMS trigger
-> customer reply check
-> YES: notify salesman, contact, quotation, Won/Lost
-> NO: 2 hour follow-up and sales reminder

## Requirements

- Node.js 20+
- MongoDB
- Redis
- Meta WhatsApp Business Platform / Cloud API credentials
- Public HTTPS backend URL for webhooks
- IndiaMART Push API enabled on your seller account

## Backend setup

```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

For local development without Redis, keep:

```text
REDIS_URL=memory
```

This runs automation actions in the API process. In production, use a real Redis URL and run the worker process separately.

## Frontend setup

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Default backend: `http://localhost:5000`
Default frontend: `http://localhost:5173`

## IndiaMART Listener URL

After deployment, configure:

```text
https://random-name.loca.lt/api/webhooks/indiamart
```

The IndiaMART mapper intentionally keeps `rawPayload`. On the first real lead, inspect the saved payload and adjust `src/services/indiamartMapper.js` if your account sends different field names.

## Google Sheets live sync

The backend can push every new IndiaMART lead and status update to Google Sheets.

In `backend/.env`, set:

```text
GOOGLE_SHEETS_WEBHOOK_URL=https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec
GOOGLE_SHEETS_SPREADSHEET_ID=1VM5W_Z8_1hwq6webSvMPHV3NNRN15uHLE5ZMwF-ed0o
GOOGLE_SHEETS_SPREADSHEET_URL=https://docs.google.com/spreadsheets/d/1VM5W_Z8_1hwq6webSvMPHV3NNRN15uHLE5ZMwF-ed0o/edit?usp=sharing
GOOGLE_SHEETS_TAB_NAME=Leads
```

Use this Google Apps Script in your sheet, then deploy it as a Web App with access set to anyone with the link:

```javascript
function doPost(e) {
  const payload = JSON.parse(e.postData.contents || "{}");
  const sheetName = payload.sheetName || "Leads";
  const lead = payload.lead || {};
  const spreadsheetId = payload.spreadsheetId || "1VM5W_Z8_1hwq6webSvMPHV3NNRN15uHLE5ZMwF-ed0o";
  const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  const sheet = spreadsheet.getSheetByName(sheetName)
    || spreadsheet.insertSheet(sheetName);

  const headers = [
    "leadId", "externalLeadId", "source", "status", "temperature",
    "name", "mobile", "email", "company", "city", "state",
    "product", "quantity", "message", "assignedTo", "whatsappStatus",
    "firstMessageSent", "nextFollowUp", "followUpNote", "createdAt", "updatedAt"
  ];

  if (sheet.getLastRow() === 0) sheet.appendRow(headers);

  const row = headers.map((key) => lead[key] || "");
  const values = sheet.getDataRange().getValues();
  const idColumn = headers.indexOf("leadId");
  const existingIndex = values.findIndex((item, index) => index > 0 && item[idColumn] === lead.leadId);

  if (existingIndex > 0) {
    sheet.getRange(existingIndex + 1, 1, 1, headers.length).setValues([row]);
  } else {
    sheet.appendRow(row);
  }

  return ContentService.createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}
```

## WhatsApp

Set `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN`, `META_APP_SECRET`, and `META_GRAPH_VERSION`.

Create/approve a template such as:

```text
Name: indiamart_new_enquiry
Language: en_US

Hello {{1}},
Thank you for your enquiry for {{2}}.
We have received your requirement and our sales team will contact you shortly.
```

Cloud API webhooks require a public HTTPS callback:

```text
https://random-name.loca.lt/api/webhooks/whatsapp
```

Use `WHATSAPP_VERIFY_TOKEN` when Meta verifies the callback.

## SMS

SMS runs in mock mode until `SMS_API_URL` is configured.

```text
SMS_API_URL=
SMS_API_KEY=
SMS_AUTH_HEADER=Authorization
SMS_SENDER_ID=
SMS_DEFAULT_MESSAGE=Hi {{name}}, thanks for your IndiaMART enquiry about {{product}}. Our team will contact you shortly.
DEFAULT_SMS_DELAY_MINUTES=0
```

Manual trigger:

```bash
curl -X POST http://localhost:5000/api/leads/LEAD_ID/sms \
  -H "Content-Type: application/json" \
  -d '{}'
```

## Add sales users

```bash
curl -X POST http://localhost:5000/api/users \
  -H "Content-Type: application/json" \
  -d '{"name":"Rahul","email":"rahul@example.com","role":"sales"}'
```

## Default automation rule

On backend startup, the API creates this default rule if it does not already exist:

- `ASSIGN_USER` immediately, using round-robin active sales users
- `SEND_WHATSAPP` immediately, using `WHATSAPP_DEFAULT_TEMPLATE`
- `SEND_SMS` immediately, using `SMS_DEFAULT_MESSAGE`
- `CREATE_FOLLOWUP` after `DEFAULT_NO_REPLY_FOLLOWUP_MINUTES`
- `NOTIFY_USER` after `DEFAULT_NO_REPLY_NOTIFY_MINUTES`
- `CUSTOMER_REPLIED` automation notifies the salesman immediately

Delayed no-reply actions are skipped automatically after the customer replies on WhatsApp.

## Create or customize an automation rule

```bash
curl -X POST http://localhost:5000/api/automations \
  -H "Content-Type: application/json" \
  -d '{
    "name":"IndiaMART new lead",
    "trigger":"LEAD_CREATED",
    "source":"IndiaMART",
    "active":true,
    "actions":[
      {"type":"ASSIGN_USER","delayMinutes":0,"config":{}},
      {"type":"SEND_WHATSAPP","delayMinutes":0,"config":{"templateName":"indiamart_new_enquiry","language":"en_US"}},
      {"type":"SEND_SMS","delayMinutes":0,"config":{"message":"Hi {{name}}, thanks for your IndiaMART enquiry about {{product}}. Our team will contact you shortly."}},
      {"type":"CREATE_FOLLOWUP","delayMinutes":120,"config":{"note":"Call if customer has not replied"}},
      {"type":"NOTIFY_USER","delayMinutes":120,"config":{"note":"No WhatsApp reply after 2 hours. Notify assigned salesperson.","skipIfCustomerReplied":true}}
    ]
  }'
```

## Test IndiaMART webhook locally

```bash
curl -X POST http://localhost:5000/api/webhooks/indiamart \
  -H "Content-Type: application/json" \
  -d '{
    "UNIQUE_QUERY_ID":"TEST-1001",
    "SENDER_NAME":"Amit Sharma",
    "SENDER_MOBILE":"9876543210",
    "SENDER_EMAIL":"amit@example.com",
    "SENDER_CITY":"Delhi",
    "SENDER_STATE":"Delhi",
    "SUBJECT":"Memory Foam Pillow",
    "QUERY_MESSAGE":"Need 500 pcs"
  }'
```

## Important production notes

1. Keep IndiaMART and Meta secrets only in backend environment variables.
2. Use HTTPS.
3. Verify WhatsApp webhook signatures with `META_APP_SECRET` (included).
4. Run API and BullMQ worker as separate processes in production.
5. Use a managed Redis/MongoDB and backups.
6. Do not spam buyers. Use approved WhatsApp templates and valid business messaging consent/policies.
7. Add authentication/RBAC before exposing the CRM to staff.
