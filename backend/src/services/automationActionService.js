import Lead from "../models/Lead.js";
import { assignLead } from "./assignmentService.js";
import { sendLeadSms } from "./smsService.js";
import { sendLeadTemplate } from "./whatsappService.js";

export async function executeAutomationAction({ leadId, action }) {
  const lead = await Lead.findById(leadId);
  if (!lead) return { skipped: true, reason: "Lead not found" };

  switch (action.type) {
    case "ASSIGN_USER":
    case "ASSIGN_ROUND_ROBIN":
      return assignLead(lead);

    case "SEND_WHATSAPP":
      if (action.delayMinutes > 0 && lead.customerRepliedAt) {
        return { skipped: true, reason: "Customer already replied" };
      }
      return sendLeadTemplate(lead, action.config || {});

    case "SEND_SMS":
      if (action.delayMinutes > 0 && lead.customerRepliedAt) {
        return { skipped: true, reason: "Customer already replied" };
      }
      return sendLeadSms(lead, action.config || {});

    case "CHANGE_STATUS":
      lead.status = action.config?.status || lead.status;
      await lead.save();
      return { status: lead.status };

    case "CREATE_FOLLOWUP":
      if (lead.customerRepliedAt) {
        return { skipped: true, reason: "Customer already replied" };
      }
      lead.status = "Follow Up";
      lead.nextFollowUp = new Date();
      lead.followUpNote = action.config?.note || "Follow up with lead";
      await lead.save();
      return { followUp: true };

    case "NOTIFY_USER":
      if (action.config?.skipIfCustomerReplied !== false && lead.customerRepliedAt) {
        return { skipped: true, reason: "Customer already replied" };
      }
      lead.followUpNote =
        action.config?.note ||
        "Notify assigned salesperson: customer has not replied yet";
      await lead.save();
      console.log("Sales notification", {
        leadId: String(lead._id),
        assignedTo: lead.assignedTo ? String(lead.assignedTo) : null,
        message: lead.followUpNote,
      });
      return { notified: true };

    default:
      throw new Error(`Unsupported action: ${action.type}`);
  }
}
