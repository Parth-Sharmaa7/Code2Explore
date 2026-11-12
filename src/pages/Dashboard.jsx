import { Link, useNavigate, Navigate } from "react-router-dom";

function Dashboard() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  if (!localStorage.getItem("token")) {
    return <Navigate to="/login" replace />;
  }

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login");
  };

  const features = [
    {
      title: "My Profile",
      description: "Manage your personal information and skills.",
      path: "/profile",
      icon: "👤",
    },
    {
      title: "Achievements",
      description: "Showcase your achievements and milestones.",
      path: "/achievements",
      icon: "🏆",
    },
    {
      title: "AI Interview Questions",
      description: "Generate personalized interview questions.",
      path: "/ai-questions",
      icon: "🤖",
    },
    {
      title: "Record Interview",
      description: "Practice answering questions on camera.",
      path: "/video-recorder",
      icon: "🎥",
    },
    {
      title: "Video History",
      description: "Review your previously recorded answers.",
      path: "/video-history",
      icon: "📁",
    },
  ];

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#0b1020",
        color: "white",
        padding: "35px",
      }}
    >
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <h2 style={{ color: "#a78bfa" }}>Code2Explore</h2>
        <button
          onClick={handleLogout}
          style={{ padding: "10px 20px", cursor: "pointer" }}
        >
          Logout
        </button>
      </header>

      <section style={{ marginTop: "55px" }}>
        <h1>Welcome back, {user.name || "Student"}! 👋</h1>
        <p style={{ color: "#a1a1aa" }}>
          Your personal AI-powered interview preparation dashboard.
        </p>
      </section>

      <section
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
          gap: "22px",
          marginTop: "40px",
        }}
      >
        {features.map((feature) => (
          <Link
            to={feature.path}
            key={feature.path}
            style={{
              textDecoration: "none",
              color: "white",
              background: "#171f35",
              border: "1px solid #303b59",
              borderRadius: "15px",
              padding: "25px",
            }}
          >
            <h2>{feature.icon}</h2>
            <h3>{feature.title}</h3>
            <p style={{ color: "#a1a1aa" }}>{feature.description}</p>
            <span style={{ color: "#a78bfa" }}>Explore →</span>
          </Link>
        ))}
      </section>
    </div>
  );
}

export default Dashboard;
