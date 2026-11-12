import { useState, useEffect } from "react";
import "./Profile.css";

function Profile() {
  const [education, setEducation] = useState("");
  const [interests, setInterests] = useState("");
  const [skills, setSkills] = useState("");
  const [bio, setBio] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const token = localStorage.getItem("token");

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const response = await fetch("http://127.0.0.1:5000/api/profile", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (response.ok && data.profile) {
          setEducation(data.profile.education || "");
          setInterests(data.profile.interests || "");
          setSkills(data.profile.skills || "");
          setBio(data.profile.bio || "");
        }
      } catch (error) {
        console.error("Profile loading error:", error);
      }
    };

    if (token) fetchProfile();
  }, [token]);

  const handleSave = async (e) => {
    e.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      const response = await fetch("http://127.0.0.1:5000/api/profile/save", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          education,
          interests,
          skills,
          bio,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || "Profile save failed");
        return;
      }

      setMessage("Profile saved successfully!");
    } catch (error) {
      setMessage("Server se connection nahi ho paya.");
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return <div className="profile-page">Please login first.</div>;
  }

  return (
    <div className="profile-page">
      <div className="profile-card">
        <h1>My Student Profile</h1>
        <p>Tell us about yourself and your career interests.</p>

        <form onSubmit={handleSave}>
          <div className="profile-group">
            <label>Education</label>
            <input
              type="text"
              placeholder="e.g. B.Tech Computer Science"
              value={education}
              onChange={(e) => setEducation(e.target.value)}
              required
            />
          </div>

          <div className="profile-group">
            <label>Interests</label>
            <textarea
              placeholder="e.g. Web Development, AI, Data Science"
              value={interests}
              onChange={(e) => setInterests(e.target.value)}
              required
            />
          </div>

          <div className="profile-group">
            <label>Skills</label>
            <textarea
              placeholder="e.g. HTML, CSS, JavaScript, React"
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              required
            />
          </div>

          <div className="profile-group">
            <label>About Me</label>
            <textarea
              placeholder="Write something about yourself..."
              value={bio}
              onChange={(e) => setBio(e.target.value)}
            />
          </div>

          <button type="submit" disabled={loading}>
            {loading ? "Saving..." : "Save Profile"}
          </button>
        </form>

        {message && <p>{message}</p>}
      </div>
    </div>
  );
}

export default Profile;
