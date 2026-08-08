import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, index: true },
    phone: String,
    role: { type: String, enum: ["admin", "sales"], default: "sales" },
    active: { type: Boolean, default: true },
    lastAssignedAt: { type: Date, default: new Date(0) },
  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);
