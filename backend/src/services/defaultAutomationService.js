import Automation from "../models/Automation.js";

function noReplyFollowUpDelay() {
  return Number(process.env.DEFAULT_NO_REPLY_FOLLOWUP_MINUTES || 120);
}

function noReplyNotifyDelay() {
  return Number(process.env.DEFAULT_NO_REPLY_NOTIFY_MINUTES || 120);
}

function smsAction() {
  return {
    type: "SEND_SMS",
    delayMinutes: Number(process.env.DEFAULT_SMS_DELAY_MINUTES || 0),
    config: {
      message:
        process.env.SMS_DEFAULT_MESSAGE ||
        "Hi {{name}}, thanks for your IndiaMART enquiry about {{product}}. Our team will contact you shortly.",
      senderId: process.env.SMS_SENDER_ID || "",
    },
  };
}

function defaultLeadActions() {
  return [
    {
      type: "ASSIGN_USER",
      delayMinutes: 0,
      config: {},
    },
    {
      type: "SEND_WHATSAPP",
      delayMinutes: 0,
      config: {
        templateName: process.env.WHATSAPP_DEFAULT_TEMPLATE || "indiamart_new_enquiry",
        language: process.env.WHATSAPP_DEFAULT_LANGUAGE || "en_US",
      },
    },
    smsAction(),
    {
      type: "CREATE_FOLLOWUP",
      delayMinutes: noReplyFollowUpDelay(),
      config: {
        note: "Call if customer has not replied on WhatsApp",
      },
    },
    {
      type: "NOTIFY_USER",
      delayMinutes: noReplyNotifyDelay(),
      config: {
        note: "No WhatsApp reply after 2 hours. Notify assigned salesperson.",
        skipIfCustomerReplied: true,
      },
    },
  ];
}

function replyActions() {
  return [
    {
      type: "CHANGE_STATUS",
      delayMinutes: 0,
      config: {
        status: "Contacted",
      },
    },
    {
      type: "NOTIFY_USER",
      delayMinutes: 0,
      config: {
        note: "Customer replied on WhatsApp. Salesman should contact and send quotation.",
        skipIfCustomerReplied: false,
      },
    },
  ];
}

async function ensureLeadCreatedAutomation() {
  return Automation.findOneAndUpdate(
    { name: "IndiaMART New Lead" },
    {
      $set: {
        active: true,
        trigger: "LEAD_CREATED",
        source: "IndiaMART",
        conditions: [],
        actions: defaultLeadActions(),
      },
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  );
}

async function ensureCustomerReplyAutomation() {
  return Automation.findOneAndUpdate(
    { name: "WhatsApp Customer Reply" },
    {
      $set: {
        active: true,
        trigger: "CUSTOMER_REPLIED",
        source: "IndiaMART",
        conditions: [],
        actions: replyActions(),
      },
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  );
}

export async function ensureDefaultAutomations() {
  const leadRule = await ensureLeadCreatedAutomation();
  await ensureCustomerReplyAutomation();
  return leadRule;
}
