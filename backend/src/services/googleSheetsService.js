import axios from "axios";

function formatDate(value) {
  return value ? new Date(value).toISOString() : "";
}

function normalizeLead(lead) {
  const doc = typeof lead.toObject === "function" ? lead.toObject() : lead;

  return {
    leadId: String(doc._id || ""),
    externalLeadId: doc.externalLeadId || "",
    source: doc.source || "IndiaMART",
    status: doc.status || "",
    temperature: doc.temperature || "",
    name: doc.name || "",
    mobile: doc.mobile || "",
    email: doc.email || "",
    company: doc.company || "",
    city: doc.city || "",
    state: doc.state || "",
    product: doc.product || "",
    quantity: doc.quantity || "",
    message: doc.message || "",
    assignedTo: doc.assignedTo?.name || String(doc.assignedTo || ""),
    whatsappStatus: doc.whatsapp?.status || "",
    firstMessageSent: Boolean(doc.whatsapp?.firstMessageSent),
    nextFollowUp: formatDate(doc.nextFollowUp),
    followUpNote: doc.followUpNote || "",
    createdAt: formatDate(doc.createdAt),
    updatedAt: formatDate(doc.updatedAt),
  };
}

export async function syncLeadToGoogleSheet(lead, event = "lead.updated") {
  const webhookUrl = process.env.GOOGLE_SHEETS_WEBHOOK_URL;
  if (!webhookUrl) return { skipped: true, reason: "Google Sheets webhook not configured" };

  try {
    const payload = {
      event,
      spreadsheetId: process.env.GOOGLE_SHEETS_SPREADSHEET_ID || "",
      spreadsheetUrl: process.env.GOOGLE_SHEETS_SPREADSHEET_URL || "",
      sheetName: process.env.GOOGLE_SHEETS_TAB_NAME || "Leads",
      lead: normalizeLead(lead),
    };

    const response = await axios.post(webhookUrl, payload, {
      timeout: 8000,
      headers: { "Content-Type": "application/json" },
    });

    return response.data || { synced: true };
  } catch (error) {
    console.error("Google Sheets sync error", error.response?.data || error.message);
    return { synced: false, error: error.message };
  }
}
