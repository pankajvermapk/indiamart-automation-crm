import Lead from "../models/Lead.js";
import { mapIndiaMartPayload } from "../services/indiamartMapper.js";
import { runLeadAutomations } from "../services/automationService.js";
import { syncLeadToGoogleSheet } from "../services/googleSheetsService.js";

export async function receiveIndiaMartLead(req, res) {
  try {
    const expectedToken = process.env.INDIAMART_WEBHOOK_TOKEN;
    if (expectedToken) {
      const token = req.get("x-webhook-token") || req.query.token;
      if (token !== expectedToken) {
        return res.status(401).json({ success: false, message: "Invalid webhook token" });
      }
    }

    const mapped = mapIndiaMartPayload(req.body || {});

    if (!mapped.externalLeadId && !mapped.mobile) {
      return res.status(400).json({
        success: false,
        message: "Payload has neither lead id nor mobile",
      });
    }

    let lead;

    if (mapped.externalLeadId) {
      const existing = await Lead.findOne({
        source: "IndiaMART",
        externalLeadId: mapped.externalLeadId,
      });

      if (existing) {
        return res.status(200).json({
          success: true,
          duplicate: true,
          leadId: existing._id,
        });
      }

      lead = await Lead.create(mapped);
    } else {
      const recent = await Lead.findOne({
        source: "IndiaMART",
        mobile: mapped.mobile,
        product: mapped.product,
        createdAt: { $gte: new Date(Date.now() - 10 * 60 * 1000) },
      });

      if (recent) {
        return res.status(200).json({
          success: true,
          duplicate: true,
          leadId: recent._id,
        });
      }

      lead = await Lead.create(mapped);
    }

    // ACK quickly; automations are queued.
    res.status(200).json({
      success: true,
      leadId: lead._id,
    });

    runLeadAutomations(lead, "LEAD_CREATED").catch((err) =>
      console.error("Automation enqueue error", err)
    );
    syncLeadToGoogleSheet(lead, "lead.created");
  } catch (error) {
    console.error("IndiaMART webhook error", error);
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: "Webhook processing failed" });
    }
  }
}
