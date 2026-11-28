const axios = require("axios");
const FormData = require("form-data");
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

// Upload folder
const uploadDir = path.join(__dirname, "..", "uploads");
fs.mkdirSync(uploadDir, { recursive: true });

// Common file storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },

  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname) || ".webm";

    const uniqueName =
      Date.now() + "-" + Math.round(Math.random() * 1e9) + extension;

    cb(null, uniqueName);
  },
});

// Video upload configuration
const videoUpload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 },

  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("video/")) {
      cb(null, true);
    } else {
      cb(new Error("Only video files are allowed"));
    }
  },
});

// Audio upload configuration
const audioUpload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 },

  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      "audio/webm",
      "video/webm",
      "audio/ogg",
      "audio/wav",
      "audio/mpeg",
      "audio/mp4",
      "audio/x-wav",
    ];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Unsupported audio format"));
    }
  },
});

// Upload interview answer video
router.post("/upload", verifyToken, videoUpload.single("video"), (req, res) => {
  const { question_id } = req.body;

  if (!req.file || !question_id) {
    if (req.file) fs.unlink(req.file.path, () => {});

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
        `INSERT INTO video_recordings
          (user_id, question_id, video_path)
          VALUES (?, ?, ?)`,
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

// Upload interview answer audio + generate speech analysis
router.post(
  "/audio-upload",
  verifyToken,
  audioUpload.single("audio"),
  async (req, res) => {
    const { question_id } = req.body;

    if (!req.file || !question_id) {
      if (req.file) fs.unlink(req.file.path, () => {});

      return res.status(400).json({
        message: "Audio and question ID are required",
      });
    }

    const audioPath = `uploads/${req.file.filename}`;

    // Verify question ownership
    db.query(
      "SELECT id FROM interview_questions WHERE id = ? AND user_id = ?",
      [question_id, req.user.id],
      (err, results) => {
        if (err) {
          fs.unlink(req.file.path, () => {});

          return res.status(500).json({
            message: "Database error",
          });
        }

        if (results.length === 0) {
          fs.unlink(req.file.path, () => {});

          return res.status(403).json({
            message: "Invalid question or access denied",
          });
        }

        // Save audio details first
        db.query(
          `INSERT INTO audio_recordings
            (user_id, question_id, audio_path, transcription, analysis)
           VALUES (?, ?, ?, NULL, NULL)`,
          [req.user.id, question_id, audioPath],
          async (insertError, result) => {
            if (insertError) {
              console.error("Audio Database Error:", insertError);

              fs.unlink(req.file.path, () => {});

              return res.status(500).json({
                message: "Could not save audio details",
              });
            }

            const audioId = result.insertId;

            try {
              // Prepare audio for Python Whisper API
              const form = new FormData();

              form.append("audio", fs.createReadStream(req.file.path), {
                filename: req.file.filename,
                contentType: req.file.mimetype,
              });

              // Send audio to Python service
              const response = await axios.post(
                "http://127.0.0.1:8000/transcribe",
                form,
                {
                  headers: form.getHeaders(),
                  timeout: 120000,
                  maxBodyLength: Infinity,
                },
              );

              const transcription = response.data.transcription || "";
              const analysis = response.data.analysis || null;

              // Convert analysis object into JSON for MySQL
              const analysisJSON = analysis ? JSON.stringify(analysis) : null;

              // Save transcription and analysis in MySQL
              db.query(
                `UPDATE audio_recordings
                 SET transcription = ?, analysis = ?
                 WHERE id = ? AND user_id = ?`,
                [transcription, analysisJSON, audioId, req.user.id],
                (updateError) => {
                  if (updateError) {
                    console.error("Analysis Database Error:", updateError);

                    return res.status(201).json({
                      message: "Audio uploaded, but report could not be saved.",
                      audioId,
                      audioPath,
                      transcription,
                      analysis,
                      transcriptionStatus: "save_failed",
                    });
                  }

                  return res.status(201).json({
                    message: "Audio uploaded and analyzed successfully!",
                    audioId,
                    audioPath,
                    transcription,
                    analysis,
                    transcriptionStatus: "completed",
                  });
                },
              );
            } catch (error) {
              console.error(
                "Transcription Error:",
                error.response?.data || error.message,
              );

              // Audio is already saved, so don't lose it
              return res.status(201).json({
                message:
                  "Audio uploaded successfully, but transcription failed.",
                audioId,
                audioPath,
                transcription: "",
                analysis: null,
                transcriptionStatus: "failed",
              });
            }
          },
        );
      },
    );
  },
);

// Get speech report for a particular audio recording
router.get("/audio-report/:id", verifyToken, (req, res) => {
  const audioId = req.params.id;

  db.query(
    `SELECT id, question_id, transcription, analysis, created_at
     FROM audio_recordings
     WHERE id = ? AND user_id = ?`,
    [audioId, req.user.id],
    (err, results) => {
      if (err) {
        console.error("Audio Report Error:", err);

        return res.status(500).json({
          message: "Could not fetch speech report",
        });
      }

      if (results.length === 0) {
        return res.status(404).json({
          message: "Speech report not found",
        });
      }

      const report = results[0];

      // Handle JSON returned as either object or string
      if (typeof report.analysis === "string") {
        try {
          report.analysis = JSON.parse(report.analysis);
        } catch (parseError) {
          report.analysis = null;
        }
      }

      return res.status(200).json({
        report,
      });
    },
  );
});

// Get logged-in user's video history
router.get("/", verifyToken, (req, res) => {
  db.query(
    `SELECT vr.id, vr.question_id, vr.video_path, vr.created_at,
      iq.question_text
     FROM video_recordings vr
     JOIN interview_questions iq ON vr.question_id = iq.id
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
