import { useEffect, useRef, useState } from "react";

function VideoRecorder() {
  const [questions, setQuestions] = useState([]);
  const [selectedQuestion, setSelectedQuestion] = useState("");
  const [stream, setStream] = useState(null);
  const [recording, setRecording] = useState(false);
  const [videoBlob, setVideoBlob] = useState(null);
  const [message, setMessage] = useState("");

  const videoRef = useRef(null);
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);

  const token = localStorage.getItem("token");

  useEffect(() => {
    fetch("http://127.0.0.1:5000/api/ai/questions", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then((res) => res.json())
      .then((data) => setQuestions(data.questions || []))
      .catch(() => setMessage("Could not load questions"));
  }, [token]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const startCamera = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });

      setStream(mediaStream);
      streamRef.current = mediaStream;

      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }

      setMessage("Camera started successfully!");
    } catch (error) {
      setMessage("Camera permission denied or camera unavailable.");
    }
  };

  const startRecording = () => {
    if (!stream) {
      setMessage("Please start your camera first.");
      return;
    }

    if (!selectedQuestion) {
      setMessage("Please select a question first.");
      return;
    }

    chunksRef.current = [];

    const recorder = new MediaRecorder(stream);
    recorderRef.current = recorder;

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        chunksRef.current.push(event.data);
      }
    };

    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, {
        type: "video/webm",
      });

      setVideoBlob(blob);
      setMessage("Recording completed! Preview your video.");
    };

    recorder.start();
    setRecording(true);
    setVideoBlob(null);
    setMessage("Recording started...");
  };

  const stopRecording = () => {
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
      setRecording(false);
    }
  };

  const uploadVideo = async () => {
    if (!videoBlob || !selectedQuestion) {
      setMessage("Please record a video first.");
      return;
    }

    const formData = new FormData();

    formData.append("video", videoBlob, "answer.webm");
    formData.append("question_id", selectedQuestion);

    try {
      const response = await fetch("http://127.0.0.1:5000/api/videos/upload", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Upload failed");
      }

      setMessage("Video uploaded successfully!");
      setVideoBlob(null);
    } catch (error) {
      setMessage(error.message);
    }
  };

  return (
    <div style={{ padding: "30px", color: "white" }}>
      <h1>Interview Video Recorder</h1>

      <select
        value={selectedQuestion}
        onChange={(e) => setSelectedQuestion(e.target.value)}
      >
        <option value="">Select an interview question</option>

        {questions.map((question) => (
          <option key={question.id} value={question.id}>
            {question.question_text}
          </option>
        ))}
      </select>

      <br />
      <br />

      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        width="500"
        style={{ background: "#222", borderRadius: "10px" }}
      />

      <br />
      <br />

      <button onClick={startCamera}>Start Camera</button>

      <button onClick={startRecording} disabled={recording}>
        Start Recording
      </button>

      <button onClick={stopRecording} disabled={!recording}>
        Stop Recording
      </button>

      {videoBlob && (
        <>
          <h3>Recorded Video Preview</h3>

          <video src={URL.createObjectURL(videoBlob)} controls width="500" />

          <br />

          <button onClick={uploadVideo}>Upload Video</button>
        </>
      )}

      <p>{message}</p>
    </div>
  );
}

export default VideoRecorder;
