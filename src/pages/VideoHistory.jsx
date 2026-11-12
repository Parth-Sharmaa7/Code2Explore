import { useEffect, useState } from "react";

function VideoHistory() {
  const [videos, setVideos] = useState([]);
  const [message, setMessage] = useState("Loading videos...");

  const token = localStorage.getItem("token");

  useEffect(() => {
    let cancelled = false;
    const objectUrls = [];

    const loadVideos = async () => {
      try {
        const response = await fetch("http://127.0.0.1:5000/api/videos", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Could not load videos");
        }

        const videoList = await Promise.all(
          (data.videos || []).map(async (video) => {
            const videoResponse = await fetch(
              `http://127.0.0.1:5000/api/videos/${video.id}`,
              {
                headers: {
                  Authorization: `Bearer ${token}`,
                },
              },
            );

            if (!videoResponse.ok) {
              throw new Error("Could not load a video");
            }

            const blob = await videoResponse.blob();
            const videoUrl = URL.createObjectURL(blob);

            objectUrls.push(videoUrl);

            return {
              ...video,
              videoUrl,
            };
          }),
        );

        if (cancelled) return;

        setVideos(videoList);

        setMessage(videoList.length ? "" : "No recorded videos found.");
      } catch (error) {
        if (!cancelled) {
          setMessage(error.message);
        }
      }
    };

    loadVideos();

    return () => {
      cancelled = true;
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [token]);

  return (
    <div style={{ padding: "30px", color: "white" }}>
      <h1>My Video History</h1>

      {message && <p>{message}</p>}

      {videos.map((video) => (
        <div
          key={video.id}
          style={{
            background: "#1e1b35",
            padding: "20px",
            marginBottom: "20px",
            borderRadius: "12px",
          }}
        >
          <h3>{video.question_text}</h3>

          <video
            controls
            playsInline
            width="500"
            style={{ maxWidth: "100%" }}
            src={video.videoUrl}
          />

          <p>Recorded on: {new Date(video.created_at).toLocaleString()}</p>
        </div>
      ))}
    </div>
  );
}

export default VideoHistory;
