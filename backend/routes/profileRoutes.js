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
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({
      message: "Invalid or expired token",
    });
  }
};

// Save or update student profile
router.post("/save", verifyToken, (req, res) => {
  const { education, interests, skills, bio } = req.body;

  const userId = req.user.id;

  db.query(
    `INSERT INTO student_profiles
     (user_id, education, interests, skills, bio)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
     education = VALUES(education),
     interests = VALUES(interests),
     skills = VALUES(skills),
     bio = VALUES(bio)`,
    [userId, education, interests, skills, bio],
    (err) => {
      if (err) {
        console.error("Profile Save Error:", err);
        return res.status(500).json({
          message: "Could not save profile",
        });
      }

      return res.status(200).json({
        message: "Profile saved successfully!",
      });
    },
  );
});

// Get logged-in user's profile
router.get("/", verifyToken, (req, res) => {
  db.query(
    "SELECT * FROM student_profiles WHERE user_id = ?",
    [req.user.id],
    (err, results) => {
      if (err) {
        return res.status(500).json({
          message: "Could not fetch profile",
        });
      }

      return res.status(200).json({
        profile: results[0] || null,
      });
    },
  );
});

module.exports = router;
