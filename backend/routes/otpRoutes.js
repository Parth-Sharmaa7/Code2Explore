const express = require("express");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const db = require("../db");
const transporter = require("../mailer");

const router = express.Router();

// Generate and send OTP
router.post("/send-otp", (req, res) => {
  const { email } = req.body;

  if (!email) {
    return res.status(400).json({
      message: "Email is required",
    });
  }

  db.query(
    "SELECT id, email_verified FROM users WHERE email = ?",
    [email],
    async (err, results) => {
      if (err) {
        return res.status(500).json({
          message: "Database error",
        });
      }

      if (results.length === 0) {
        return res.status(404).json({
          message: "User not found. Please register first.",
        });
      }

      const user = results[0];

      if (user.email_verified) {
        return res.status(400).json({
          message: "Email already verified",
        });
      }

      try {
        // Generate 6-digit OTP
        const otp = crypto.randomInt(100000, 1000000).toString();

        // Hash OTP before saving
        const otpHash = await bcrypt.hash(otp, 10);

        // OTP expires in 5 minutes
        const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

        // Remove previous OTP records
        db.query(
          "DELETE FROM otp_verifications WHERE user_id = ?",
          [user.id],
          async (deleteErr) => {
            if (deleteErr) {
              return res.status(500).json({
                message: "Could not prepare OTP",
              });
            }

            db.query(
              `INSERT INTO otp_verifications
               (user_id, otp_hash, expires_at)
               VALUES (?, ?, ?)`,
              [user.id, otpHash, expiresAt],
              async (insertErr) => {
                if (insertErr) {
                  return res.status(500).json({
                    message: "Could not save OTP",
                  });
                }

                try {
                  await transporter.sendMail({
                    from: process.env.EMAIL_USER,
                    to: email,
                    subject: "Your Code2Explore Verification OTP",
                    text: `Your OTP is ${otp}. It is valid for 5 minutes.`,
                  });

                  return res.status(200).json({
                    message: "OTP sent successfully to your email",
                  });
                } catch (mailError) {
                  console.error(
                    "OTP Email Error:",
                    mailError.message,
                    mailError.code,
                    mailError.response,
                  );
                  db.query("DELETE FROM otp_verifications WHERE user_id = ?", [
                    user.id,
                  ]);

                  return res.status(500).json({
                    message: "Could not send OTP email",
                  });
                }
              },
            );
          },
        );
      } catch (error) {
        return res.status(500).json({
          message: "Server error",
        });
      }
    },
  );
});

// Verify OTP
router.post("/verify-otp", (req, res) => {
  const { email, otp } = req.body;

  if (!email || !otp) {
    return res.status(400).json({
      message: "Email and OTP are required",
    });
  }

  db.query(
    `SELECT ov.id, ov.otp_hash, ov.expires_at, ov.attempts, u.id AS user_id
     FROM otp_verifications ov
     JOIN users u ON ov.user_id = u.id
     WHERE u.email = ?`,
    [email],
    async (err, results) => {
      if (err) {
        return res.status(500).json({
          message: "Database error",
        });
      }

      if (results.length === 0) {
        return res.status(400).json({
          message: "OTP not found. Please request a new OTP.",
        });
      }

      const record = results[0];

      if (new Date(record.expires_at).getTime() <= Date.now()) {
        return res.status(400).json({
          message: "OTP expired. Please request a new OTP.",
        });
      }

      if (record.attempts >= 5) {
        return res.status(429).json({
          message: "Too many attempts. Please request a new OTP.",
        });
      }

      const isMatch = await bcrypt.compare(otp, record.otp_hash);

      if (!isMatch) {
        db.query(
          "UPDATE otp_verifications SET attempts = attempts + 1 WHERE id = ?",
          [record.id],
        );

        return res.status(400).json({
          message: "Invalid OTP",
        });
      }

      db.query(
        "UPDATE users SET email_verified = TRUE WHERE id = ?",
        [record.user_id],
        (updateErr) => {
          if (updateErr) {
            return res.status(500).json({
              message: "Verification failed",
            });
          }

          db.query("DELETE FROM otp_verifications WHERE user_id = ?", [
            record.user_id,
          ]);

          return res.status(200).json({
            message: "Email verified successfully!",
          });
        },
      );
    },
  );
});

module.exports = router;
