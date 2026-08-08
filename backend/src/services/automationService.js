import Automation from "../models/Automation.js";
import { enqueueAutomationAction } from "../queues/automationQueue.js";

function getValue(obj, path) {
  return String(path || "")
    .split(".")
    .reduce((acc, key) => (acc == null ? undefined : acc[key]), obj);
}

function matchesCondition(lead, condition) {
  const actual = getValue(lead, condition.field);

  if (condition.operator === "exists") {
    return actual !== undefined && actual !== null && actual !== "";
  }

  if (condition.operator === "equals") {
    return String(actual ?? "").toLowerCase() === String(condition.value ?? "").toLowerCase();
  }

  if (condition.operator === "contains") {
    return String(actual ?? "").toLowerCase().includes(String(condition.value ?? "").toLowerCase());
  }

  return false;
}

export async function runLeadAutomations(lead, trigger = "LEAD_CREATED") {
  const rules = await Automation.find({
    active: true,
    trigger,
    $or: [{ source: lead.source }, { source: { $exists: false } }, { source: "" }],
  });

  for (const rule of rules) {
    const ok = (rule.conditions || []).every((c) => matchesCondition(lead.toObject(), c));
    if (!ok) continue;

    for (const action of rule.actions || []) {
      await enqueueAutomationAction({
        leadId: String(lead._id),
        action: action.toObject(),
      });
    }
  }
}
