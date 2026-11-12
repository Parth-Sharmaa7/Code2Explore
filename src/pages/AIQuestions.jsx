import { useState } from "react";
import "./AIQuestions.css";

function AIQuestions() {
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const generateQuestions = async () => {
    setLoading(true);
    setError("");
    setQuestions([]);

    const token = localStorage.getItem("token");

    if (!token) {
      setError("Please login first!");
      setLoading(false);
      return;
    }

    try {
      const response = await fetch("http://127.0.0.1:5000/api/ai/generate", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Something went wrong");
      }

      const questionList = data.questions
        .split("\n")
        .filter((question) => question.trim() !== "");

      setQuestions(questionList);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ai-questions-container">
      <h1>AI Interview Questions</h1>

      <p>
        Generate personalized interview questions based on your profile,
        interests and skills.
      </p>

      <button onClick={generateQuestions} disabled={loading}>
        {loading ? "Generating..." : "Generate My Questions"}
      </button>

      {error && <p className="ai-error">{error}</p>}

      {questions.length > 0 && (
        <div className="questions-list">
          <h2>Your Personalized Questions</h2>

          {questions.map((question, index) => (
            <div className="question-card" key={index}>
              {question}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default AIQuestions;
