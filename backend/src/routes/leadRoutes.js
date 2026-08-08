import { Router } from "express";
import {
  dashboardStats,
  listLeads,
  triggerSmsForLead,
  updateLead,
} from "../controllers/leadController.js";

const router = Router();
router.get("/", listLeads);
router.get("/stats", dashboardStats);
router.post("/:id/sms", triggerSmsForLead);
router.patch("/:id", updateLead);

export default router;
