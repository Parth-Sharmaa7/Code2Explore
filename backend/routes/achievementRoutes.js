const express = require("express");
const db = require("../db");
const jwt = require("jsonwebtoken");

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

// Add achievement
router.post("/add", verifyToken, (req, res) => {
  const { title, description, achievementDate } = req.body;

  if (!title) {
    return res.status(400).json({
      message: "Achievement title is required",
    });
  }

  db.query(
    `INSERT INTO achievements
     (user_id, title, description, achievement_date)
     VALUES (?, ?, ?, ?)`,
    [req.user.id, title, description || null, achievementDate || null],
    (err, result) => {
      if (err) {
        console.error("Achievement Error:", err);
        return res.status(500).json({
          message: "Could not save achievement",
        });
      }

      res.status(201).json({
        message: "Achievement added successfully!",
        id: result.insertId,
      });
    },
  );
});

// Get logged-in user's achievements
router.get("/", verifyToken, (req, res) => {
  db.query(
    "SELECT * FROM achievements WHERE user_id = ? ORDER BY created_at DESC",
    [req.user.id],
    (err, results) => {
      if (err) {
        return res.status(500).json({
          message: "Could not fetch achievements",
        });
      }

      res.status(200).json({
        achievements: results,
      });
    },
  );
});

module.exports = router;
