import { Link, useLocation, useNavigate } from "react-router-dom";
import React, { useEffect, useState } from "react";
import { apiRequest, buildSocialAuthUrl } from "../utils/apiConfig";
import { persistAuthSession } from "../utils/authStorage";
import { useLanguage } from "../context/LanguageContext";
import { FaGoogle, FaFacebookF } from "react-icons/fa";
import { ArrowLeft } from "lucide-react";
import "../components/auth.css";

function Signin() {
  const navigate = useNavigate();
  const location = useLocation();
  const { setLanguage } = useLanguage();

  const [form, setForm] = useState({
    email: "",
    password: ""
  });
  const [oauthError, setOauthError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const err = params.get("oauthError");
    if (err) {
      setOauthError(err);
    }
  }, [location.search]);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setOauthError("");

    try {
      const res = await apiRequest("post", "/api/auth/login", form);

      persistAuthSession(res.data.token, res.data.user, setLanguage);

      alert("Login successful!");

      // Lands on the profile choices selection panel first
      navigate("/profile");

    } catch (err) {
      alert(
        err.response?.data?.msg ||
        "Invalid credentials"
      );
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-top-nav">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="btn-back-options"
            title="Return to landing page"
          >
            <ArrowLeft size={15} style={{ marginRight: 6 }} /> Back
          </button>
        </div>
        <h2>Welcome Back</h2>
        {oauthError && (
          <p
            role="alert"
            style={{
              color: "#b91c1c",
              background: "#fef2f2",
              border: "1px solid #fecaca",
              padding: "0.75rem 1rem",
              fontSize: "0.85rem",
              marginBottom: "1rem"
            }}
          >
            {oauthError}
          </p>
        )}
        <form onSubmit={handleSubmit}>
          <input className="auth-input" name="email" type="email" placeholder="Email Address" onChange={handleChange} required />
          <input className="auth-input" name="password" type="password" placeholder="Password" onChange={handleChange} required />
          <button className="auth-button">Sign In</button>
        </form>
        <div className="social-divider"></div>
        <div className="social-icons-wrapper">
          <a
            href={buildSocialAuthUrl("google")}
            className="social-icon-btn google"
            title="Continue with Google"
            aria-label="Continue with Google"
          >
            <FaGoogle />
          </a>
          <a
            href={buildSocialAuthUrl("facebook")}
            className="social-icon-btn facebook"
            title="Continue with Facebook"
            aria-label="Continue with Facebook"
          >
            <FaFacebookF />
          </a>
        </div>
        <div className="auth-footer">
          Don't have an account? <Link to="/signup" className="auth-link"> Register</Link>
        </div>
      </div>
    </div>
  );
}

export default Signin;
