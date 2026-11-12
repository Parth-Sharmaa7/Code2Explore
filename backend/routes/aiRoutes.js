const express = require("express");
const jwt = require("jsonwebtoken");
const db = require("../db");
const { GoogleGenAI } = require("@google/genai");

const router = express.Router();

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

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

// Generate personalized interview questions
router.post("/generate", verifyToken, (req, res) => {
  db.query(
    "SELECT education, interests, skills FROM student_profiles WHERE user_id = ?",
    [req.user.id],
    async (err, results) => {
      if (err) {
        console.error("Profile Fetch Error:", err);
        return res.status(500).json({
          message: "Could not fetch student profile",
        });
      }

      if (results.length === 0) {
        return res.status(400).json({
          message: "Please complete your profile first",
        });
      }

      const profile = results[0];

      if (!profile.interests && !profile.skills) {
        return res.status(400).json({
          message: "Please add your interests and skills first",
        });
      }

      try {
        const prompt = `
You are an expert interview preparation coach.

Generate exactly 10 personalized interview questions for this student.

Education: ${profile.education || "Not provided"}
Interests: ${profile.interests || "Not provided"}
Skills: ${profile.skills || "Not provided"}

Requirements:
1. Questions must match the student's skills and interests.
2. Include technical and general interview questions.
3. Start with beginner-level questions and gradually increase difficulty.
4. Keep each question clear and practical.
5. Return only a numbered list of 10 questions.
`;

        let response;
        let lastError;

        const models = ["gemini-3.8-flash", "gemini-3.5-flash-lite"];

        for (const model of models) {
          try {
            console.log("Trying Gemini model:", model);

            response = await Promise.race([
              ai.models.generateContent({
                model: model,
                contents: prompt,
              }),
              new Promise((_, reject) =>
                setTimeout(
                  () => reject(new Error("Gemini request timed out")),
                  30000,
                ),
              ),
            ]);

            console.log("AI questions generated using:", model);
            break;
          } catch (error) {
            lastError = error;
            console.log(model, "failed. Trying backup model...");
          }
        }

        if (!response) {
          throw lastError;
        }

        const questionTexts = response.text
          .split("\n")
          .map((line) => line.replace(/^\s*[*-]?\s*\d+[.)]\s*/, "").trim())
          .filter((line) => line.length > 0);

        if (questionTexts.length === 0) {
          throw new Error("No questions received from Gemini");
        }

        const savedQuestions = await Promise.all(
          questionTexts.map(
            (question) =>
              new Promise((resolve, reject) => {
                db.query(
                  "INSERT INTO interview_questions (user_id, question_text) VALUES (?, ?)",
                  [req.user.id, question],
                  (err, result) => {
                    if (err) {
                      reject(err);
                    } else {
                      resolve({
                        id: result.insertId,
                        questionText: question,
                      });
                    }
                  },
                );
              }),
          ),
        );

        return res.status(200).json({
          message: "Questions generated and saved successfully!",
          questions: response.text,
          savedQuestions: savedQuestions,
        });
      } catch (error) {
        console.error("Gemini API Error:", error);

        return res.status(500).json({
          message: "AI question generation failed. Please try again.",
        });
      }
    },
  );
});

// Get previously saved interview questions
router.get("/questions", verifyToken, (req, res) => {
  db.query(
    `SELECT id, question_text
     FROM interview_questions
     WHERE user_id = ?
     ORDER BY created_at DESC`,
    [req.user.id],
    (err, results) => {
      if (err) {
        console.error("Questions Fetch Error:", err);
        return res.status(500).json({
          message: "Could not fetch questions",
        });
      }

      return res.status(200).json({
        questions: results,
      });
    },
  );
});

module.exports = router;
