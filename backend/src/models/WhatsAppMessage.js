import mongoose from "mongoose";

const schema = new mongoose.Schema(
  {
    lead: { type: mongoose.Schema.Types.ObjectId, ref: "Lead", index: true },
    whatsappMessageId: { type: String, index: true },
    direction: { type: String, enum: ["incoming", "outgoing"], required: true },
    type: String,
    message: String,
    status: {
      type: String,
      enum: ["queued", "sent", "delivered", "read", "failed", "received"],
      default: "queued",
    },
    sentAt: Date,
    deliveredAt: Date,
    readAt: Date,
    failedAt: Date,
    rawPayload: mongoose.Schema.Types.Mixed,
  },
  { timestamps: true }
);

export default mongoose.model("WhatsAppMessage", schema);
