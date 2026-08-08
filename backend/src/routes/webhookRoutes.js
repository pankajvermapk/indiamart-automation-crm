import { Router } from "express";
import { receiveIndiaMartLead } from "../controllers/indiamartController.js";
import {
  receiveWhatsAppWebhook,
  verifyWhatsAppWebhook,
} from "../controllers/whatsappController.js";

const router = Router();

router.post("/indiamart", receiveIndiaMartLead);
router.get("/whatsapp", verifyWhatsAppWebhook);
router.post("/whatsapp", receiveWhatsAppWebhook);

export default router;
