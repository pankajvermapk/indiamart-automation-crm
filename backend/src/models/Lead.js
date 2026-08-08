import mongoose from "mongoose";

const leadSchema = new mongoose.Schema(
  {
    externalLeadId: { type: String, index: true },
    source: { type: String, default: "IndiaMART", index: true },
    enquiryType: String,
    name: String,
    mobile: { type: String, index: true },
    email: String,
    company: String,
    city: String,
    state: String,
    product: String,
    quantity: String,
    message: String,
    status: {
      type: String,
      enum: ["New", "Contacted", "Interested", "Follow Up", "Quotation Sent", "Won", "Lost"],
      default: "New",
      index: true,
    },
    temperature: {
      type: String,
      enum: ["Hot", "Warm", "Cold"],
      default: "Warm",
    },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    nextFollowUp: Date,
    followUpNote: String,
    customerRepliedAt: Date,
    whatsapp: {
      firstMessageSent: { type: Boolean, default: false },
      lastMessageAt: Date,
      lastMessageId: String,
      status: String,
    },
    sms: {
      firstMessageSent: { type: Boolean, default: false },
      lastMessageAt: Date,
      lastMessageId: String,
      status: String,
    },
    rawPayload: mongoose.Schema.Types.Mixed,
  },
  { timestamps: true }
);

leadSchema.index(
  { source: 1, externalLeadId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      externalLeadId: { $exists: true, $type: "string" },
    },
  }
);

export default mongoose.model("Lead", leadSchema);
