import Login from "./pages/Login";
import { Routes, Route } from "react-router-dom";
import "./App.css";
import Register from "./pages/Register";
import Profile from "./pages/Profile";
import Achievements from "./pages/Achievements";
import AIQuestions from "./pages/AIQuestions";
import VideoRecorder from "./pages/VideoRecorder";
import VideoHistory from "./pages/VideoHistory";
import Dashboard from "./pages/Dashboard";
import ProtectedRoute from "./components/ProtectedRoute";
function Home() {
  return (
    <div className="app">
      <nav className="navbar">
        <a href="#home" className="logo">
          Code2Explore<span>.</span>
        </a>

        <div className="nav-links">
          <a href="#home">Home</a>
          <a href="#features">Features</a>
          <a href="/login">Login</a>
          <a href="/register" className="nav-button">
            Register
          </a>
        </div>
      </nav>

      <main>
        <section className="hero-section" id="home">
          <div className="hero-badge">AI POWERED INTERVIEW PREPARATION</div>
          <h1>
            Practice Smarter.
            <br />
            <span>Improve Faster.</span>
          </h1>
          <p>
            Your personal AI-powered interview preparation platform.
            <br />
            Build confidence, improve your skills and get career-ready.
          </p>
          <a href="/register" className="primary-button">
            Get Started →
          </a>
          <div className="hero-note">
            Your journey towards career success starts here.
          </div>
        </section>

        <section className="features" id="features">
          <div className="section-heading">
            <span>OUR FEATURES</span>
            <h2>Everything You Need to Succeed</h2>
            <p>
              Prepare for your dream job with personalized AI-powered tools.
            </p>
          </div>

          <div className="feature-cards">
            <div className="feature-card">
              <div className="feature-icon">🤖</div>
              <h3>AI Interview Questions</h3>
              <p>
                Get personalized interview questions based on your interests,
                skills and profile.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon">🎥</div>
              <h3>Video Practice</h3>
              <p>
                Record your answers and practice speaking confidently for real
                interviews.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon">📈</div>
              <h3>Track Your Progress</h3>
              <p>
                Save your achievements and monitor your interview preparation
                journey.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        © 2026 Code2Explore. Practice Smarter. Improve Faster.
      </footer>
    </div>
  );
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/register" element={<Register />} />
      <Route path="/login" element={<Login />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/profile" element={<Profile />} />
        <Route path="/achievements" element={<Achievements />} />
        <Route path="/ai-questions" element={<AIQuestions />} />
        <Route path="/video-recorder" element={<VideoRecorder />} />
        <Route path="/video-history" element={<VideoHistory />} />
        <Route path="/dashboard" element={<Dashboard />} />
      </Route>
    </Routes>
  );
}

export default App;
