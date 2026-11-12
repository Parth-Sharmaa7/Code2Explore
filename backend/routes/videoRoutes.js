const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const jwt = require("jsonwebtoken");
const db = require("../db");

const router = express.Router();

// Verify logged-in user
const verifyToken = (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];

  if (!token) {
    return res.status(401).json({
      message: "Please login first",
    });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (error) {
    return res.status(401).json({
      message: "Invalid or expired token",
    });
  }
};

// Create uploads folder if it doesn't exist
const uploadDir = path.join(__dirname, "..", "uploads");
fs.mkdirSync(uploadDir, { recursive: true });

// Video storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },

  filename: (req, file, cb) => {
    const uniqueName =
      Date.now() + "-" + Math.round(Math.random() * 1e9) + ".webm";

    cb(null, uniqueName);
  },
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 100 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("video/")) {
      cb(null, true);
    } else {
      cb(new Error("Only video files are allowed"));
    }
  },
});

// Upload interview answer video
router.post("/upload", verifyToken, upload.single("video"), (req, res) => {
  const { question_id } = req.body;

  if (!req.file || !question_id) {
    return res.status(400).json({
      message: "Video and question ID are required",
    });
  }

  db.query(
    "SELECT id FROM interview_questions WHERE id = ? AND user_id = ?",
    [question_id, req.user.id],
    (err, results) => {
      if (err || results.length === 0) {
        fs.unlink(req.file.path, () => {});

        return res.status(403).json({
          message: "Invalid question or access denied",
        });
      }

      const videoPath = `uploads/${req.file.filename}`;

      db.query(
        "INSERT INTO video_recordings (user_id, question_id, video_path) VALUES (?, ?, ?)",
        [req.user.id, question_id, videoPath],
        (insertError, result) => {
          if (insertError) {
            fs.unlink(req.file.path, () => {});

            return res.status(500).json({
              message: "Could not save video details",
            });
          }

          return res.status(201).json({
            message: "Video uploaded successfully!",
            videoId: result.insertId,
            videoPath,
          });
        },
      );
    },
  );
});

// Get logged-in user's video history
router.get("/", verifyToken, (req, res) => {
  db.query(
    `SELECT 
      vr.id,
      vr.question_id,
      vr.video_path,
      vr.created_at,
      iq.question_text
    FROM video_recordings vr
    JOIN interview_questions iq
      ON vr.question_id = iq.id
    WHERE vr.user_id = ?
    ORDER BY vr.created_at DESC`,
    [req.user.id],
    (err, results) => {
      if (err) {
        console.error("Video History Error:", err);

        return res.status(500).json({
          message: "Could not fetch video history",
        });
      }

      return res.status(200).json({
        videos: results,
      });
    },
  );
});

// Play a video securely
router.get("/:id", verifyToken, (req, res) => {
  const videoId = req.params.id;

  db.query(
    "SELECT video_path FROM video_recordings WHERE id = ? AND user_id = ?",
    [videoId, req.user.id],
    (err, results) => {
      if (err) {
        return res.status(500).json({
          message: "Could not fetch video",
        });
      }

      if (results.length === 0) {
        return res.status(404).json({
          message: "Video not found",
        });
      }

      const videoFile = path.resolve(__dirname, "..", results[0].video_path);

      res.sendFile(videoFile, (error) => {
        if (error && !res.headersSent) {
          res.status(404).json({
            message: "Video file not found",
          });
        }
      });
    },
  );
});
module.exports = router;
