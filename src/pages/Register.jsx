import { useState } from "react";
import "./Register.css";

function Register() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [userId, setUserId] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [verified, setVerified] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleRegister = async (e) => {
    e.preventDefault();
    setMessage("");

    if (password !== confirmPassword) {
      setMessage("Passwords do not match!");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("http://127.0.0.1:5000/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          password,
          confirmPassword,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || "Registration failed");
        return;
      }

      setUserId(data.userId);

      const otpResponse = await fetch(
        "http://127.0.0.1:5000/api/otp/send-otp",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        },
      );

      const otpData = await otpResponse.json();

      if (!otpResponse.ok) {
        setMessage(
          `Account created! User ID: ${data.userId}. ${otpData.message}`,
        );
        return;
      }

      setOtpSent(true);
      setMessage(
        `Account created! Your User ID is ${data.userId}. OTP sent to your email.`,
      );
    } catch (error) {
      setMessage("Server se connection nahi ho paya.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      const response = await fetch("http://127.0.0.1:5000/api/otp/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp }),
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || "OTP verification failed");
        return;
      }

      setVerified(true);
      setMessage("Email verified successfully! You can now login.");
    } catch (error) {
      setMessage("Server se connection nahi ho paya.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="register-page">
      <div className="register-card">
        <h1>
          {verified
            ? "Email Verified!"
            : otpSent
              ? "Verify Email"
              : "Create Account"}
        </h1>

        <p className="register-subtitle">
          {verified
            ? "Your Code2Explore account is ready."
            : otpSent
              ? `Enter the OTP sent to ${email}`
              : "Join Code2Explore and start your career journey."}
        </p>

        {!otpSent && (
          <form onSubmit={handleRegister}>
            <div className="form-group">
              <label>Full Name</label>
              <input
                type="text"
                placeholder="Enter your full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label>Email Address</label>
              <input
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label>Password</label>
              <input
                type="password"
                placeholder="Create a password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                required
              />
            </div>

            <div className="form-group">
              <label>Confirm Password</label>
              <input
                type="password"
                placeholder="Confirm your password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                minLength={8}
                required
              />
            </div>

            <button
              type="submit"
              className="register-submit"
              disabled={loading}
            >
              {loading ? "Creating Account..." : "Create Account"}
            </button>
          </form>
        )}

        {otpSent && !verified && (
          <form onSubmit={handleVerifyOTP}>
            <div className="form-group">
              <label>Enter 6-Digit OTP</label>
              <input
                type="text"
                placeholder="Enter OTP"
                value={otp}
                onChange={(e) =>
                  setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                maxLength={6}
                inputMode="numeric"
                required
              />
            </div>

            <button
              type="submit"
              className="register-submit"
              disabled={loading || otp.length !== 6}
            >
              {loading ? "Verifying..." : "Verify OTP"}
            </button>
          </form>
        )}

        {message && <p>{message}</p>}

        {verified && (
          <p className="login-text">
            Your User ID: <strong>{userId}</strong>
          </p>
        )}

        {(!otpSent || verified) && (
          <p className="login-text">
            Already have an account? <a href="/login">Login</a>
          </p>
        )}
      </div>
    </div>
  );
}

export default Register;
