import crypto from "crypto";
import Lead from "../models/Lead.js";
import WhatsAppMessage from "../models/WhatsAppMessage.js";
import { runLeadAutomations } from "../services/automationService.js";
import { mobileLookupVariants, normalizeIndianMobile } from "../utils/phone.js";

export function verifyWhatsAppWebhook(req, res) {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return res.status(200).send(challenge);
  }

  return res.sendStatus(403);
}

function signatureValid(req) {
  if (!process.env.META_APP_SECRET) return true;

  const signature = req.get("x-hub-signature-256");
  if (!signature || !req.rawBody) return false;

  const expected =
    "sha256=" +
    crypto
      .createHmac("sha256", process.env.META_APP_SECRET)
      .update(req.rawBody)
      .digest("hex");

  try {
    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expected)
    );
  } catch {
    return false;
  }
}

export async function receiveWhatsAppWebhook(req, res) {
  if (!signatureValid(req)) return res.sendStatus(401);

  res.sendStatus(200);

  try {
    const changes = req.body?.entry?.flatMap((e) => e.changes || []) || [];

    for (const change of changes) {
      const value = change.value || {};

      for (const msg of value.messages || []) {
        const mobile = normalizeIndianMobile(msg.from);
        const text = msg.text?.body || msg.button?.text || msg.interactive?.button_reply?.title || "";

        const lead = await Lead.findOne({
          mobile: { $in: mobileLookupVariants(mobile) },
        }).sort({ createdAt: -1 });
        if (!lead) continue;

        const firstReply = !lead.customerRepliedAt;
        lead.customerRepliedAt = new Date();
        if (lead.status === "New" || lead.status === "Follow Up") lead.status = "Contacted";
        await lead.save();

        await WhatsAppMessage.create({
          lead: lead._id,
          whatsappMessageId: msg.id,
          direction: "incoming",
          type: msg.type,
          message: text,
          status: "received",
          rawPayload: msg,
        });

        if (firstReply) {
          runLeadAutomations(lead, "CUSTOMER_REPLIED").catch((error) =>
            console.error("Customer reply automation error", error)
          );
        }
      }

      for (const status of value.statuses || []) {
        const update = { status: status.status, rawPayload: status };
        if (status.status === "delivered") update.deliveredAt = new Date();
        if (status.status === "read") update.readAt = new Date();
        if (status.status === "failed") update.failedAt = new Date();

        const message = await WhatsAppMessage.findOneAndUpdate(
          { whatsappMessageId: status.id },
          { $set: update },
          { new: true }
        );

        if (message?.lead) {
          await Lead.findByIdAndUpdate(message.lead, {
            $set: {
              "whatsapp.status": status.status,
              "whatsapp.lastMessageAt": new Date(),
            },
          });
        }
      }
    }
  } catch (error) {
    console.error("WhatsApp webhook processing error", error);
  }
}
