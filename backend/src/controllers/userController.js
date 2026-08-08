import User from "../models/User.js";

export async function listUsers(req, res) {
  res.json(await User.find().sort({ name: 1 }));
}

export async function createUser(req, res) {
  const user = await User.create(req.body);
  res.status(201).json(user);
}
