import User from "../models/User.js";

export async function assignLead(lead) {
  const user = await User.findOne({
    role: "sales",
    active: true,
  }).sort({ lastAssignedAt: 1, createdAt: 1 });

  if (!user) return null;

  lead.assignedTo = user._id;
  await lead.save();

  user.lastAssignedAt = new Date();
  await user.save();

  return user;
}

export const assignRoundRobin = assignLead;
