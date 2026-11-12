const express = require("express");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const db = require("../db");

const router = express.Router();

// Registration API
router.post("/register", async (req, res) => {
  try {
    const { fullName, email, password, confirmPassword } = req.body;

    // Check empty fields
    if (!fullName || !email || !password || !confirmPassword) {
      return res.status(400).json({
        message: "Please fill all fields",
      });
    }

    // Check password match
    if (password !== confirmPassword) {
      return res.status(400).json({
        message: "Passwords do not match",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "Password must be at least 8 characters",
      });
    }

    // Check existing email
    db.query(
      "SELECT id FROM users WHERE email = ?",
      [email],
      async (err, results) => {
        if (err) {
          return res.status(500).json({
            message: "Database error",
          });
        }

        if (results.length > 0) {
          return res.status(409).json({
            message: "Email already registered",
          });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Generate unique user ID
        const userId =
          "C2E" + crypto.randomBytes(4).toString("hex").toUpperCase();

        // Save user in database
        db.query(
          `INSERT INTO users
                    (user_id, full_name, email, password_hash)
                    VALUES (?, ?, ?, ?)`,
          [userId, fullName, email, hashedPassword],
          (err) => {
            if (err) {
              return res.status(500).json({
                message: "Registration failed",
              });
            }

            res.status(201).json({
              message: "Registration successful",
              userId: userId,
            });
          },
        );
      },
    );
  } catch (error) {
    res.status(500).json({
      message: "Server error",
    });
  }
});

// Login API
router.post("/login", (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      message: "Please enter email and password",
    });
  }

  db.query(
    "SELECT * FROM users WHERE email = ?",
    [email],
    async (err, results) => {
      if (err) {
        return res.status(500).json({
          message: "Database error",
        });
      }

      if (results.length === 0) {
        return res.status(401).json({
          message: "Invalid email or password",
        });
      }

      const user = results[0];
      if (!user.email_verified) {
        return res.status(403).json({
          message: "Please verify your email before logging in.",
        });
      }

      const isMatch = await bcrypt.compare(password, user.password_hash);

      if (!isMatch) {
        return res.status(401).json({
          message: "Invalid email or password",
        });
      }

      const token = require("jsonwebtoken").sign(
        {
          id: user.id,
          userId: user.user_id,
        },
        process.env.JWT_SECRET,
        { expiresIn: "1d" },
      );

      return res.status(200).json({
        message: "Login successful",
        token: token,
        user: {
          userId: user.user_id,
          fullName: user.full_name,
          email: user.email,
        },
      });
    },
  );
});

router.get("/test", (req, res) => {
  res.send("Auth Routes Working!");
});

module.exports = router;
