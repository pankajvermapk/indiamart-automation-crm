import axios from "axios";
import WhatsAppMessage from "../models/WhatsAppMessage.js";

function configured() {
  return Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN &&
    process.env.WHATSAPP_PHONE_NUMBER_ID &&
    process.env.META_GRAPH_VERSION
  );
}

export async function sendWhatsAppTemplate({
  mobile,
  templateName,
  language = "en_US",
  parameters = [],
}) {
  if (!mobile) return { skipped: true, reason: "No mobile number" };

  if (!configured()) {
    console.log("[WhatsApp MOCK]", { to: mobile, templateName, language, parameters });
    return { mocked: true };
  }

  const url = `https://graph.facebook.com/${process.env.META_GRAPH_VERSION}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  const components = [];

  if (parameters.length) {
    components.push({
      type: "body",
      parameters: parameters.map((value) => ({
        type: "text",
        text: String(value),
      })),
    });
  }

  const response = await axios.post(
    url,
    {
      messaging_product: "whatsapp",
      to: mobile,
      type: "template",
      template: {
        name: templateName,
        language: { code: language },
        components,
      },
    },
    {
      headers: {
        Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
    }
  );

  return response.data;
}

export async function sendLeadTemplate(lead, config = {}) {
  if (!lead.mobile) return { skipped: true, reason: "No mobile number" };

  const templateName =
    config.templateName ||
    process.env.WHATSAPP_DEFAULT_TEMPLATE ||
    "indiamart_new_enquiry";

  const language =
    config.language ||
    process.env.WHATSAPP_DEFAULT_LANGUAGE ||
    "en_US";

  const responseData = await sendWhatsAppTemplate({
    mobile: lead.mobile,
    templateName,
    language,
    parameters: [
      lead.name || "Customer",
      lead.product || "your requirement",
    ],
  });

  const wamid = responseData?.messages?.[0]?.id;

  await WhatsAppMessage.create({
    lead: lead._id,
    whatsappMessageId: wamid,
    direction: "outgoing",
    type: "template",
    message: `${templateName}: ${lead.name || "Customer"} / ${lead.product || "requirement"}`,
    status: responseData?.mocked ? "queued" : "sent",
    sentAt: new Date(),
    rawPayload: responseData,
  });

  lead.whatsapp.firstMessageSent = true;
  lead.whatsapp.lastMessageAt = new Date();
  lead.whatsapp.lastMessageId = wamid;
  lead.whatsapp.status = responseData?.mocked ? "mocked" : "sent";
  await lead.save();

  return responseData;
}
