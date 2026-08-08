import mongoose from "mongoose";

const automationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    active: { type: Boolean, default: true },
    trigger: {
      type: String,
      enum: [
        "LEAD_CREATED",
        "CUSTOMER_REPLIED",
        "STATUS_CHANGED",
        "NO_RESPONSE",
        "FOLLOWUP_DUE",
      ],
      required: true,
    },
    source: String,
    conditions: [
      {
        field: String,
        operator: { type: String, enum: ["equals", "contains", "exists"] },
        value: mongoose.Schema.Types.Mixed,
      },
    ],
    actions: [
      {
        type: {
          type: String,
          enum: [
            "ASSIGN_USER",
            "ASSIGN_ROUND_ROBIN",
            "SEND_WHATSAPP",
            "SEND_SMS",
            "CHANGE_STATUS",
            "CREATE_FOLLOWUP",
            "NOTIFY_USER",
          ],
          required: true,
        },
        config: mongoose.Schema.Types.Mixed,
        delayMinutes: { type: Number, default: 0 },
      },
    ],
  },
  { timestamps: true }
);

export default mongoose.model("Automation", automationSchema);
