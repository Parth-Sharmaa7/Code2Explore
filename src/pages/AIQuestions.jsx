import { useState, useRef, useEffect } from "react";
import "./AIQuestions.css";

function AIQuestions() {
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [visibleAnswers, setVisibleAnswers] = useState({});
  const [audioUrls, setAudioUrls] = useState({});
  const [recordingId, setRecordingId] = useState(null);
  const [uploadingId, setUploadingId] = useState(null);
  const [messages, setMessages] = useState({});
  const [reports, setReports] = useState({});

  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const activeQuestionRef = useRef(null);
  const audioBlobsRef = useRef({});

  const generateQuestions = async () => {
    setLoading(true);
    setError("");
    setQuestions([]);
    setVisibleAnswers({});
    setMessages({});
    setReports({});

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

      if (!Array.isArray(data.questions)) {
        throw new Error("Invalid questions received from server");
      }

      setQuestions(data.questions);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const toggleAnswer = (id) => {
    setVisibleAnswers((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const startRecording = async (questionId) => {
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
        throw new Error("Audio recording is not supported by this browser.");
      }

      if (recorderRef.current?.state === "recording") {
        setError("Please stop the current recording first.");
        return;
      }

      setError("");

      setMessages((prev) => ({
        ...prev,
        [questionId]: "",
      }));

      setReports((prev) => ({
        ...prev,
        [questionId]: null,
      }));

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });

      streamRef.current = stream;
      chunksRef.current = [];
      activeQuestionRef.current = questionId;

      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const audioBlob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });

        const audioUrl = URL.createObjectURL(audioBlob);

        audioBlobsRef.current[questionId] = audioBlob;

        setAudioUrls((prev) => {
          if (prev[questionId]) {
            URL.revokeObjectURL(prev[questionId]);
          }

          return {
            ...prev,
            [questionId]: audioUrl,
          };
        });

        setRecordingId(null);

        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        recorderRef.current = null;
        activeQuestionRef.current = null;

        setMessages((prev) => ({
          ...prev,
          [questionId]: "Recording completed! Listen to it before submitting.",
        }));
      };

      recorder.start();
      setRecordingId(questionId);
    } catch (err) {
      setError(err.message || "Could not start recording.");

      streamRef.current?.getTracks().forEach((track) => track.stop());

      streamRef.current = null;
      setRecordingId(null);
    }
  };

  const stopRecording = () => {
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
    }
  };

  const uploadRecording = async (questionId) => {
    const audioBlob = audioBlobsRef.current[questionId];
    const token = localStorage.getItem("token");

    if (!audioBlob) {
      setMessages((prev) => ({
        ...prev,
        [questionId]: "Please record your answer first.",
      }));
      return;
    }

    if (!token) {
      setError("Please login again.");
      return;
    }

    setUploadingId(questionId);

    setMessages((prev) => ({
      ...prev,
      [questionId]: "Uploading and analyzing your recording...",
    }));

    try {
      const formData = new FormData();

      formData.append("audio", audioBlob, "answer.webm");
      formData.append("question_id", String(questionId));

      const response = await fetch(
        "http://127.0.0.1:5000/api/videos/audio-upload",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData,
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Audio upload failed.");
      }

      if (data.transcriptionStatus !== "completed" || !data.analysis) {
        setMessages((prev) => ({
          ...prev,
          [questionId]:
            data.message || "Audio saved, but speech analysis is unavailable.",
        }));
        return;
      }

      // Store report received from backend
      setReports((prev) => ({
        ...prev,
        [questionId]: {
          audioId: data.audioId,
          transcription: data.transcription,
          analysis: data.analysis,
        },
      }));

      setMessages((prev) => ({
        ...prev,
        [questionId]: "Speech analysis completed successfully!",
      }));
    } catch (err) {
      setMessages((prev) => ({
        ...prev,
        [questionId]: err.message,
      }));
    } finally {
      setUploadingId(null);
    }
  };

  useEffect(() => {
    return () => {
      if (recorderRef.current?.state === "recording") {
        recorderRef.current.stop();
      }

      streamRef.current?.getTracks().forEach((track) => track.stop());

      Object.values(audioUrls).forEach((url) => {
        URL.revokeObjectURL(url);
      });
    };
  }, [audioUrls]);

  // Speech report component
  const SpeechReport = ({ report }) => {
    if (!report?.analysis) return null;

    const analysis = report.analysis;

    const fillerWords = analysis.filler_words || {};
    const repeatedWords = analysis.repeated_words || [];

    return (
      <div className="speech-report">
        <div className="report-header">
          <div>
            <h3>Speech Analysis Report</h3>
            <p>Your recording has been analyzed successfully.</p>
          </div>

          <span className="report-status">Analysis Complete</span>
        </div>

        <div className="report-stats">
          <div className="report-stat">
            <h2>{analysis.total_words ?? 0}</h2>
            <p>Total Words</p>
          </div>

          <div className="report-stat">
            <h2>{analysis.speaking_speed_wpm ?? 0}</h2>
            <p>Speaking Speed (WPM)</p>
          </div>

          <div className="report-stat">
            <h2>{analysis.total_fillers ?? 0}</h2>
            <p>Filler Words</p>
          </div>

          <div className="report-stat">
            <h2>{analysis.total_repetitions ?? 0}</h2>
            <p>Repetitions</p>
          </div>

          <div className="report-stat">
            <h2>
              {analysis.duration_seconds !== undefined
                ? `${analysis.duration_seconds}s`
                : "N/A"}
            </h2>
            <p>Recording Duration</p>
          </div>
        </div>

        <div className="report-detail">
          <h4>Your Transcription</h4>

          <p className="transcription-text">
            {report.transcription || "No speech detected."}
          </p>
        </div>

        <div className="report-detail">
          <h4>Filler Word Analysis</h4>

          {Object.keys(fillerWords).length > 0 ? (
            <div className="report-word-list">
              {Object.entries(fillerWords).map(([word, count]) => (
                <span className="report-word-tag" key={word}>
                  {word}: {count}
                </span>
              ))}
            </div>
          ) : (
            <p className="report-positive">No filler words detected!</p>
          )}
        </div>

        <div className="report-detail">
          <h4>Repeated Words</h4>

          {repeatedWords.length > 0 ? (
            <div className="report-word-list">
              {repeatedWords.map((word, index) => (
                <span className="report-word-tag" key={index}>
                  {word}
                </span>
              ))}
            </div>
          ) : (
            <p className="report-positive">No repeated words detected!</p>
          )}
        </div>

        <p className="report-note">
          These metrics are based on speech transcription. They are not a
          complete assessment of interview performance.
        </p>
      </div>
    );
  };

  return (
    <div className="ai-questions-container">
      <h1>Basic Interview Preparation</h1>

      <p>
        Practice basic HR and personal interview questions and improve your
        communication skills.
      </p>

      <button onClick={generateQuestions} disabled={loading}>
        {loading ? "Generating..." : "Generate My Questions"}
      </button>

      {error && <p className="ai-error">{error}</p>}

      {questions.length > 0 && (
        <div className="questions-list">
          <h2>Your Personalized Questions</h2>

          {questions.map((item, index) => (
            <div className="question-card" key={item.id}>
              <p className="question-number">Question {index + 1}</p>

              <div className="question-tags">
                <span>{item.category}</span>
                <span>{item.difficulty}</span>
              </div>

              <h3>{item.questionText}</h3>

              <button
                className="answer-button"
                onClick={() => toggleAnswer(item.id)}
              >
                {visibleAnswers[item.id]
                  ? "Hide Reference Answer"
                  : "Show Reference Answer"}
              </button>

              {visibleAnswers[item.id] && (
                <div className="reference-answer">
                  <h4>Reference Answer</h4>
                  <p>{item.answerText}</p>
                </div>
              )}

              <div className="recording-section">
                <h4>Record Your Answer</h4>

                <p className="recording-instruction">
                  Speak clearly and answer this question in your own words.
                </p>

                {recordingId === item.id ? (
                  <button className="stop-button" onClick={stopRecording}>
                    Stop Recording
                  </button>
                ) : (
                  <button
                    className="record-button"
                    onClick={() => startRecording(item.id)}
                    disabled={recordingId !== null || uploadingId !== null}
                  >
                    {audioUrls[item.id] ? "Record Again" : "Start Recording"}
                  </button>
                )}

                {audioUrls[item.id] && (
                  <div className="audio-preview">
                    <p>Your Recording:</p>
                    <audio controls src={audioUrls[item.id]} />
                  </div>
                )}

                {audioUrls[item.id] && (
                  <button
                    className="upload-button"
                    onClick={() => uploadRecording(item.id)}
                    disabled={uploadingId === item.id}
                  >
                    {uploadingId === item.id
                      ? "Analyzing..."
                      : "Submit Recording"}
                  </button>
                )}

                {messages[item.id] && (
                  <p className="recording-message">{messages[item.id]}</p>
                )}

                {reports[item.id] && <SpeechReport report={reports[item.id]} />}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default AIQuestions;
