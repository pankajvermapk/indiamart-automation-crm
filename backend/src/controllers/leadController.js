import Lead from "../models/Lead.js";
import { syncLeadToGoogleSheet } from "../services/googleSheetsService.js";
import { sendLeadSms } from "../services/smsService.js";

export async function listLeads(req, res) {
  const {
    status,
    source,
    q,
    page = 1,
    limit = 50,
  } = req.query;

  const filter = {};
  if (status) filter.status = status;
  if (source) filter.source = source;
  if (q) {
    filter.$or = [
      { name: { $regex: q, $options: "i" } },
      { mobile: { $regex: q, $options: "i" } },
      { product: { $regex: q, $options: "i" } },
      { company: { $regex: q, $options: "i" } },
    ];
  }

  const skip = (Number(page) - 1) * Number(limit);

  const [items, total] = await Promise.all([
    Lead.find(filter)
      .populate("assignedTo", "name email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit)),
    Lead.countDocuments(filter),
  ]);

  res.json({ items, total, page: Number(page), limit: Number(limit) });
}

export async function updateLead(req, res) {
  const allowed = [
    "status",
    "temperature",
    "assignedTo",
    "nextFollowUp",
    "followUpNote",
  ];

  const update = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) update[key] = req.body[key];
  }

  const lead = await Lead.findByIdAndUpdate(
    req.params.id,
    { $set: update },
    { new: true }
  ).populate("assignedTo", "name email");

  if (!lead) return res.status(404).json({ message: "Lead not found" });
  res.json(lead);

  syncLeadToGoogleSheet(lead, "lead.updated");
}

export async function triggerSmsForLead(req, res) {
  const lead = await Lead.findById(req.params.id);
  if (!lead) return res.status(404).json({ message: "Lead not found" });

  const result = await sendLeadSms(lead, req.body || {});
  const updatedLead = await Lead.findById(req.params.id).populate("assignedTo", "name email");

  res.json({
    message: result?.mocked ? "SMS mocked successfully" : "SMS triggered successfully",
    result,
    lead: updatedLead,
  });

  syncLeadToGoogleSheet(updatedLead, "lead.sms_triggered");
}

export async function dashboardStats(req, res) {
  const [total, newLeads, followUps, won, indiaMart] = await Promise.all([
    Lead.countDocuments(),
    Lead.countDocuments({ status: "New" }),
    Lead.countDocuments({ status: "Follow Up" }),
    Lead.countDocuments({ status: "Won" }),
    Lead.countDocuments({ source: "IndiaMART" }),
  ]);

  res.json({ total, newLeads, followUps, won, indiaMart });
}
