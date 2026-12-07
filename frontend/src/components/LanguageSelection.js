import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Globe, Check, ArrowRight, Sparkles } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { apiRequest } from "../utils/apiConfig";
import "./LanguageSelection.css";

const LANGUAGE_META = {
  en: { region: "Pan-India / Global", sample: "Manage your wealth smartly" },
  hi: { region: "भारत • हिन्दी", sample: "अपनी संपत्ति का स्मार्ट प्रबंधन करें" },
  ta: { region: "தமிழ்நாடு • தமிழ்", sample: "உங்கள் நிதியை புத்திசாலித்தனமாக நிர்வகிக்கவும்" },
  te: { region: "తెలంగాణ / ఆంధ్ర • తెలుగు", sample: "మీ ఆర్థికాన్ని తెలివిగా నిర్వహించండి" },
  kn: { region: "ಕರ್ನಾಟಕ • ಕನ್ನಡ", sample: "ನಿಮ್ಮ ಹಣಕಾಸನ್ನು ಜಾಣ್ಮೆಯಿಂದ ನಿರ್ವಹಿಸಿ" },
  ml: { region: "കേരളം • മലയാളം", sample: "നിങ്ങളുടെ ധനകാര്യം മികച്ചതാക്കുക" },
  bn: { region: "পশ্চিমবঙ্গ • বাংলা", sample: "আপনার অর্থ স্মার্টভাবে পরিচালনা করুন" },
  mr: { region: "महाराष्ट्र • मराठी", sample: "तुमच्या वित्ताचे स्मार्ट व्यवस्थापन करा" }
};

function LanguageSelection() {
  const navigate = useNavigate();
  const { language, setLanguage, t, supportedLanguages } = useLanguage();
  const [selectedLang, setSelectedLang] = useState(language || "en");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/signin", { replace: true });
      return;
    }

    const userEmail = (localStorage.getItem("userEmail") || "user").toLowerCase().trim();
    const isOnboardingStep = sessionStorage.getItem("onboardingLanguageStep") === "true";
    const alreadyDone = localStorage.getItem(`${userEmail}_languageSelected`) === "true";

    // Existing users who already completed onboarding should not see this page again
    if (!isOnboardingStep && alreadyDone) {
      navigate("/homepage", { replace: true });
    }
  }, [navigate]);

  const handleSelect = (code) => {
    setSelectedLang(code);
    setLanguage(code);
  };

  const handleContinue = async () => {
    if (isSaving) return;
    setIsSaving(true);
    const token = localStorage.getItem("token");
    const userEmail = (localStorage.getItem("userEmail") || "user").toLowerCase().trim();

    try {
      setLanguage(selectedLang);
      localStorage.setItem(`${userEmail}_language`, selectedLang);
      localStorage.setItem(`${userEmail}_languageSelected`, "true");
      localStorage.setItem("fintwin_language", selectedLang);

      if (token) {
        await apiRequest(
          "put",
          "/api/profile/language",
          { preferredLanguage: selectedLang },
          {
            headers: {
              "x-auth-token": token,
              "Authorization": `Bearer ${token}`
            }
          }
        ).catch(() => {
          // Fallback to /api/profile update if dedicated endpoint unreachable
          return apiRequest(
            "put",
            "/api/profile",
            { preferredLanguage: selectedLang, languageSelected: true },
            {
              headers: {
                "x-auth-token": token,
                "Authorization": `Bearer ${token}`
              }
            }
          ).catch(() => {});
        });
      }

      sessionStorage.removeItem("onboardingLanguageStep");
      navigate("/homepage", { replace: true });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="lang-onboard-container">
      <div className="lang-onboard-card">
        <div className="lang-onboard-header">
          <span className="lang-onboard-badge">
            <Sparkles size={14} /> {t("lang_select_badge", "STEP 2 OF 2 • PERSONALIZATION")}
          </span>
          <div className="lang-onboard-icon-wrap">
            <Globe size={28} />
          </div>
          <h1>{t("lang_select_title", "Choose Your Preferred Language")}</h1>
          <p>
            {t(
              "lang_select_subtitle",
              "Select the language you want FinTwin to use across your dashboard, advisor, reports, and alerts. You can change this anytime in Settings."
            )}
          </p>
        </div>

        <div className="lang-options-grid">
          {supportedLanguages.map((lang) => {
            const isSelected = selectedLang === lang.code;
            const meta = LANGUAGE_META[lang.code] || {};
            return (
              <button
                key={lang.code}
                type="button"
                className={`lang-option-card ${isSelected ? "selected" : ""}`}
                onClick={() => handleSelect(lang.code)}
              >
                <div className="lang-option-top">
                  <span className="lang-native-name">{lang.nativeName}</span>
                  <span className={`lang-check-circle ${isSelected ? "active" : ""}`}>
                    {isSelected && <Check size={14} />}
                  </span>
                </div>
                <div className="lang-english-name">{lang.name}</div>
                {meta.region && <div className="lang-region-tag">{meta.region}</div>}
                {meta.sample && <div className="lang-sample-text">{meta.sample}</div>}
              </button>
            );
          })}
        </div>

        <div className="lang-onboard-footer">
          <p className="lang-onboard-note">
            {t("lang_select_note", "Your preference will be saved to your FinTwin profile for future logins.")}
          </p>
          <button
            type="button"
            className="lang-continue-btn"
            onClick={handleContinue}
            disabled={isSaving}
          >
            <span>
              {isSaving
                ? t("lang_select_saving", "Saving Preference...")
                : t("lang_select_continue", "Continue to Dashboard")}
            </span>
            <ArrowRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default LanguageSelection;
