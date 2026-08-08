import { Router } from "express";
import {
  listAutomations,
  createAutomation,
  updateAutomation,
} from "../controllers/automationController.js";

const router = Router();
router.get("/", listAutomations);
router.post("/", createAutomation);
router.patch("/:id", updateAutomation);

export default router;
