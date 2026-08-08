import Automation from "../models/Automation.js";

export async function listAutomations(req, res) {
  res.json(await Automation.find().sort({ createdAt: -1 }));
}

export async function createAutomation(req, res) {
  const rule = await Automation.create(req.body);
  res.status(201).json(rule);
}

export async function updateAutomation(req, res) {
  const rule = await Automation.findByIdAndUpdate(
    req.params.id,
    { $set: req.body },
    { new: true, runValidators: true }
  );
  if (!rule) return res.status(404).json({ message: "Automation not found" });
  res.json(rule);
}
