import axios from "axios";

function configured() {
  return Boolean(process.env.SMS_API_URL);
}

function applyTemplate(template, lead) {
  const values = {
    name: lead.name || "Customer",
    product: lead.product || "your requirement",
    company: lead.company || "",
    mobile: lead.mobile || "",
  };

  return String(template).replace(/\{\{(\w+)\}\}/g, (_match, key) => values[key] ?? "");
}

function defaultMessage(lead, config = {}) {
  const template =
    config.message ||
    process.env.SMS_DEFAULT_MESSAGE ||
    "Hi {{name}}, thanks for your IndiaMART enquiry about {{product}}. Our team will contact you shortly.";

  return applyTemplate(template, lead);
}

function authHeaders() {
  if (!process.env.SMS_API_KEY) return {};

  const headerName = process.env.SMS_AUTH_HEADER || "Authorization";
  const headerValue =
    headerName.toLowerCase() === "authorization"
      ? `Bearer ${process.env.SMS_API_KEY}`
      : process.env.SMS_API_KEY;

  return { [headerName]: headerValue };
}

export async function sendSms({ mobile, message, leadId, config = {} }) {
  if (!mobile) return { skipped: true, reason: "No mobile number" };

  const payload = {
    to: mobile,
    message,
    senderId: config.senderId || process.env.SMS_SENDER_ID,
    leadId,
  };

  if (!configured()) {
    console.log("[SMS MOCK]", payload);
    return {
      mocked: true,
      messageId: `mock-sms-${Date.now()}`,
      payload,
    };
  }

  const response = await axios.post(process.env.SMS_API_URL, payload, {
    headers: {
      "Content-Type": "application/json",
      ...authHeaders(),
    },
  });

  return response.data;
}

export async function sendLeadSms(lead, config = {}) {
  if (!lead.mobile) return { skipped: true, reason: "No mobile number" };

  const message = defaultMessage(lead, config);
  const responseData = await sendSms({
    mobile: lead.mobile,
    message,
    leadId: String(lead._id),
    config,
  });

  const messageId =
    responseData?.messageId ||
    responseData?.id ||
    responseData?.messages?.[0]?.id ||
    responseData?.data?.messageId;

  lead.sms = lead.sms || {};
  lead.sms.firstMessageSent = true;
  lead.sms.lastMessageAt = new Date();
  lead.sms.lastMessageId = messageId;
  lead.sms.status = responseData?.mocked ? "mocked" : "sent";
  await lead.save();

  return responseData;
}
