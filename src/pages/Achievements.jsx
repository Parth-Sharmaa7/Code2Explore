import { useState, useEffect } from "react";
import "./Achievements.css";

function Achievements() {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [achievementDate, setAchievementDate] = useState("");
  const [achievements, setAchievements] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const token = localStorage.getItem("token");

  const fetchAchievements = async () => {
    try {
      const response = await fetch("http://127.0.0.1:5000/api/achievements", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (response.ok) {
        setAchievements(data.achievements || []);
      } else {
        setMessage(data.message || "Could not load achievements");
      }
    } catch (error) {
      setMessage("Server se connection nahi ho paya.");
    }
  };

  useEffect(() => {
    if (token) fetchAchievements();
  }, []);

  const handleAddAchievement = async (e) => {
    e.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      const response = await fetch(
        "http://127.0.0.1:5000/api/achievements/add",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            title,
            description,
            achievementDate,
          }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || "Could not add achievement");
        return;
      }

      setMessage("Achievement added successfully!");
      setTitle("");
      setDescription("");
      setAchievementDate("");

      fetchAchievements();
    } catch (error) {
      setMessage("Server se connection nahi ho paya.");
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return <div>Please login first.</div>;
  }

  return (
    <div className="achievement-page">
      <div className="achievement-card">
        <h1>My Achievements 🏆</h1>
        <p>Add your certificates, competitions and accomplishments.</p>

        <form onSubmit={handleAddAchievement}>
          <div className="achievement-group">
            <label>Achievement Title</label>
            <input
              type="text"
              placeholder="e.g. Web Development Certificate"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="achievement-group">
            <label>Description</label>
            <textarea
              placeholder="Describe your achievement..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="achievement-group">
            <label>Achievement Date</label>
            <input
              type="date"
              value={achievementDate}
              onChange={(e) => setAchievementDate(e.target.value)}
            />
          </div>

          <button type="submit" disabled={loading}>
            {loading ? "Adding..." : "Add Achievement"}
          </button>
        </form>

        {message && <p>{message}</p>}

        <div className="achievement-list">
          <h2>My Records</h2>

          {achievements.length === 0 ? (
            <p>No achievements added yet.</p>
          ) : (
            achievements.map((item) => (
              <div className="achievement-item" key={item.id}>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                {item.achievement_date && (
                  <small>
                    Date: {new Date(item.achievement_date).toLocaleDateString()}
                  </small>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default Achievements;
