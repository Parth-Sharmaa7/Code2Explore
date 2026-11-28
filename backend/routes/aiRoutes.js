const express = require("express");
const jwt = require("jsonwebtoken");
const db = require("../db");
const { GoogleGenAI } = require("@google/genai");

const router = express.Router();

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

// Check available Gemini models
ai.models
  .list()
  .then(async (result) => {
    console.log("AVAILABLE GEMINI MODELS:");

    for await (const model of result) {
      console.log(JSON.stringify(model, null, 2));
    }
  })
  .catch((error) => {
    console.error("Model List Error:", error);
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

// Generate 3 basic HR interview questions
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

      const profile = results[0] || {};

      try {
        const prompt = `
You are an expert beginner-level interview preparation coach.

Generate exactly 3 basic HR and personal interview questions
for a college student or fresher.

STUDENT PROFILE:
Education: ${profile.education || "Not provided"}
Interests: ${profile.interests || "Not provided"}
Skills: ${profile.skills || "Not provided"}

Requirements:
1. Only basic HR and personal questions.
2. Cover self-introduction, personality and career goals.
3. Do not ask programming, Java, DSA or coding questions.
4. Every question must have a sample answer.
5. Use simple, natural English.
6. Do not invent personal facts. Use placeholders if needed.

Return ONLY valid JSON in this format:

[
  {
    "category": "Self Introduction",
    "difficulty": "Easy",
    "question": "Tell me about yourself.",
    "answer": "A sample answer..."
  }
]

Generate exactly 3 objects.
`;

        let response;
        let lastError;

        const models = ["gemini-3.6-flash", "gemini-3.5-flash-lite"];

        for (const model of models) {
          try {
            console.log("Trying Gemini model:", model);

            response = await ai.models.generateContent({
              model,
              contents: prompt,
            });

            console.log("Questions generated using:", model);
            break;
          } catch (error) {
            lastError = error;
            console.log(model, "failed. Trying backup model...");
          }
        }

        if (!response) {
          throw lastError;
        }

        let responseText = response.text.trim();

        responseText = responseText
          .replace(/^```json\s*/i, "")
          .replace(/^```\s*/i, "")
          .replace(/\s*```$/, "");

        const questions = JSON.parse(responseText);

        if (!Array.isArray(questions) || questions.length !== 3) {
          throw new Error("Expected exactly 3 questions");
        }

        for (const item of questions) {
          if (
            !item.category ||
            !item.difficulty ||
            !item.question ||
            !item.answer
          ) {
            throw new Error("Invalid question format");
          }
        }

        const savedQuestions = await Promise.all(
          questions.map(
            (item) =>
              new Promise((resolve, reject) => {
                db.query(
                  `INSERT INTO interview_questions
                  (user_id, question_text, answer_text, category, difficulty)
                  VALUES (?, ?, ?, ?, ?)`,
                  [
                    req.user.id,
                    item.question,
                    item.answer,
                    item.category,
                    item.difficulty,
                  ],
                  (err, result) => {
                    if (err) {
                      reject(err);
                    } else {
                      resolve({
                        id: result.insertId,
                        questionText: item.question,
                        answerText: item.answer,
                        category: item.category,
                        difficulty: item.difficulty,
                      });
                    }
                  },
                );
              }),
          ),
        );

        return res.status(200).json({
          message: "Questions generated successfully!",
          questions: savedQuestions,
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

// Get saved interview questions
router.get("/questions", verifyToken, (req, res) => {
  db.query(
    `SELECT
      id,
      question_text AS questionText,
      answer_text AS answerText,
      category,
      difficulty,
      created_at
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
