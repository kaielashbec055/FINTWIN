import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "../utils/apiConfig";
import { persistAuthSession } from "../utils/authStorage";
import { useLanguage } from "../context/LanguageContext";
import "./auth.css";

function OAuthCallback() {
  const navigate = useNavigate();
  const { setLanguage } = useLanguage();
  const [statusMessage, setStatusMessage] = useState("Completing secure sign in...");

  useEffect(() => {
    const completeOAuthLogin = async () => {
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const queryParams = new URLSearchParams(window.location.search);

      const oauthError = queryParams.get("oauthError") || hashParams.get("oauthError");
      if (oauthError) {
        navigate(`/signin?oauthError=${encodeURIComponent(oauthError)}`, { replace: true });
        return;
      }

      const token = hashParams.get("token") || queryParams.get("token");
      if (!token) {
        navigate(`/signin?oauthError=${encodeURIComponent("Missing authentication token from login provider.")}`, {
          replace: true
        });
        return;
      }

      try {
        const res = await apiRequest("get", "/api/auth/me", null, {
          headers: {
            "x-auth-token": token,
            Authorization: `Bearer ${token}`
          }
        });

        const user = res.data?.user;
        if (!user) {
          throw new Error("Unable to load user account details.");
        }

        persistAuthSession(token, user, setLanguage);
        navigate("/profile", { replace: true });
      } catch (err) {
        setStatusMessage("Sign-in verification failed. Redirecting...");
        const errMsg = err.response?.data?.msg || err.message || "Social login verification failed.";
        navigate(`/signin?oauthError=${encodeURIComponent(errMsg)}`, { replace: true });
      }
    };

    completeOAuthLogin();
  }, [navigate, setLanguage]);

  return (
    <div className="auth-container">
      <div className="auth-card" style={{ textAlign: "center" }}>
        <h2>Connecting</h2>
        <p style={{ color: "#475569", fontSize: "0.95rem" }}>{statusMessage}</p>
      </div>
    </div>
  );
}

export default OAuthCallback;
