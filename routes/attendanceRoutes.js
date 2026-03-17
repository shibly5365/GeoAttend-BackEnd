import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { protect } from "../middleware/authMiddleware.js";
import {
  checkIn,
  checkOut,
  getUserHistory,
  resetCurrentTestShopLocation,
  setCurrentTestShopLocation,
} from "../controllers/attendanceController.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, "..", "uploads");
fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) =>
    cb(
      null,
      `attendance-${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname) || ".jpg"}`,
    ),
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) {
      cb(new Error("Only image uploads are allowed"));
      return;
    }
    cb(null, true);
  },
});

const router = express.Router();
router.post("/checkin", protect, upload.single("image"), checkIn);
router.post("/checkout", protect, upload.single("image"), checkOut);
router.get("/user/:user_id", protect, getUserHistory);
router.post("/test-shop-location", protect, setCurrentTestShopLocation);
router.delete("/test-shop-location", protect, resetCurrentTestShopLocation);

export default router;
