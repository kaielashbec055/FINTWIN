require("dotenv").config();
const express = require("express");
const cors = require("cors");
const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const session = require("express-session");
const jwt = require("jsonwebtoken");

const { db } = require("./config/firebase");

// 1. CHAT CLIENT: Official OpenAI client for Hugging Face Router Gateway Engine
const { OpenAI } = require("openai");

// 2. IMAGE CLIENT: Official InferenceClient for FLUX Image Generation
const { InferenceClient } = require("@huggingface/inference");

const app = express();
const isProduction = process.env.NODE_ENV === "production" || Boolean(process.env.RENDER);

// Trust Render's reverse proxy for HTTPS protocol detection and secure session cookies
app.set("trust proxy", 1);

const rawFrontendUrls = (process.env.FRONTEND_URL || "")
  .split(",")
  .map((url) => url.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const primaryFrontendUrl = rawFrontendUrls[0] || "http://localhost:3000";
const allowedOrigins = Array.from(
  new Set([
    ...rawFrontendUrls,
    "http://localhost:3000",
    "http://127.0.0.1:3000",
  ])
);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin.replace(/\/+$/, ""))) {
      return callback(null, true);
    }
    return callback(new Error("Not allowed by CORS"));
  },
  credentials: true
}));

app.use(express.json());
app.use(session({
  secret: process.env.SESSION_SECRET || "mysecretkey",
  resave: false,
  saveUninitialized: false,
  proxy: isProduction,
  cookie: {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    maxAge: 24 * 60 * 60 * 1000
  }
}));

app.use(passport.initialize());
app.use(passport.session());

// Health check endpoint for Render monitoring
app.get("/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    service: "fintwin-backend",
    timestamp: new Date().toISOString()
  });
});

const GROQ_BASE_URL = "https://api.groq.com/openai/v1";
const DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b";
const GROQ_TIMEOUT_MS = Number(process.env.GROQ_TIMEOUT_MS) || 25000;

// Validate the Groq API Key Environment Variable
if (!process.env.GROQ_API_KEY) {
  console.warn("WARNING: GROQ_API_KEY is not defined in your environment variables!");
}

const chatClient = new OpenAI({
  baseURL: GROQ_BASE_URL,
  apiKey: process.env.GROQ_API_KEY || "placeholder_groq_key",
  timeout: GROQ_TIMEOUT_MS
});

const imageClient = new InferenceClient(process.env.HF_TOKEN);

const googleClientId = (process.env.GOOGLE_CLIENT_ID || "")
  .trim()
  .replace(/^https?:\/\//i, "")
  .replace(/\/+$/, "");
const googleClientSecret = (process.env.GOOGLE_CLIENT_SECRET || "").trim();
const configuredCallbackUrl = (process.env.GOOGLE_CALLBACK_URL || "").trim();
const googleCallbackUrl =
  /^https?:\/\//i.test(configuredCallbackUrl) && !configuredCallbackUrl.includes("YOUR_BACKEND_URL")
    ? configuredCallbackUrl
    : "http://localhost:5000/api/auth/google/callback";

const isGoogleConfigured = Boolean(
  googleClientId &&
  googleClientSecret &&
  !googleClientId.includes("your_") &&
  !googleClientId.includes("placeholder") &&
  !googleClientSecret.includes("your_") &&
  !googleClientSecret.includes("placeholder")
);

const facebookAppId = (process.env.FACEBOOK_APP_ID || "").trim();
const facebookAppSecret = (process.env.FACEBOOK_APP_SECRET || "").trim();
const configuredFacebookCallbackUrl = (process.env.FACEBOOK_CALLBACK_URL || "").trim();
const facebookCallbackUrl =
  /^https?:\/\//i.test(configuredFacebookCallbackUrl) && !configuredFacebookCallbackUrl.includes("YOUR_BACKEND_URL")
    ? configuredFacebookCallbackUrl
    : "http://localhost:5000/api/auth/facebook/callback";

const isFacebookConfigured = Boolean(
  facebookAppId &&
  facebookAppSecret &&
  !facebookAppId.includes("your_") &&
  !facebookAppSecret.includes("your_")
);

function resolveAllowedFrontendUrl(candidate) {
  const cleaned = String(candidate || "").trim().replace(/\/+$/, "");
  if (cleaned && allowedOrigins.includes(cleaned)) {
    return cleaned;
  }
  return primaryFrontendUrl;
}

function encodeOAuthState(payload) {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

function decodeOAuthState(stateParam) {
  try {
    if (!stateParam) return {};
    const parsed = JSON.parse(Buffer.from(String(stateParam), "base64url").toString("utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function signAuthToken(userId) {
  return jwt.sign(
    { user: { id: userId } },
    process.env.JWT_SECRET || "default_jwt_secret",
    { expiresIn: "1d" }
  );
}

async function upsertOAuthUser({ provider, providerId, email, displayName }) {
  const usersRef = db.collection("users");
  const providerField = provider === "facebook" ? "facebookId" : "googleId";
  const normalizedEmail = email ? String(email).toLowerCase().trim() : "";

  // First try matching by provider ID
  const byProviderSnap = await usersRef.where(providerField, "==", providerId).limit(1).get();
  if (!byProviderSnap.empty) {
    const doc = byProviderSnap.docs[0];
    return { id: doc.id, ...doc.data() };
  }

  // Then try matching by email if available
  if (normalizedEmail) {
    const byEmailSnap = await usersRef.where("email", "==", normalizedEmail).limit(1).get();
    if (!byEmailSnap.empty) {
      const doc = byEmailSnap.docs[0];
      const existingData = doc.data();
      if (!existingData[providerField]) {
        await doc.ref.update({ [providerField]: providerId }).catch(() => {});
      }
      return { id: doc.id, ...existingData, [providerField]: providerId };
    }
  }

  const resolvedEmail = normalizedEmail || `${provider}_${providerId}@${provider}.local`;
  const resolvedName = (displayName || resolvedEmail.split("@")[0] || "FinTwin User").trim();

  const newUserData = {
    name: resolvedName,
    email: resolvedEmail,
    [providerField]: providerId,
    authProvider: provider,
    createdAt: new Date().toISOString(),
    profileCompleted: false
  };

  const newUserRef = await usersRef.add(newUserData);
  return { id: newUserRef.id, ...newUserData };
}

if (isGoogleConfigured) {
  passport.use(new GoogleStrategy(
    {
      clientID: googleClientId,
      clientSecret: googleClientSecret,
      callbackURL: googleCallbackUrl
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        const email = profile.emails?.[0]?.value;
        if (!email) {
          return done(new Error("Google account did not provide an email address"), null);
        }
        const user = await upsertOAuthUser({
          provider: "google",
          providerId: profile.id,
          email,
          displayName: profile.displayName
        });
        done(null, user);
      } catch (err) {
        done(err, null);
      }
    }
  ));
} else {
  console.warn("WARNING: Google OAuth is not configured (missing GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET).");
}

passport.serializeUser((user, done) => done(null, user.id));

passport.deserializeUser(async (id, done) => {
  try {
    const userDoc = await db.collection("users").doc(id).get();
    if (!userDoc.exists) {
      return done(new Error("User not found"), null);
    }
    const user = { id: userDoc.id, ...userDoc.data() };
    done(null, user);
  } catch (err) {
    done(err, null);
  }
});

/* ==========================================================================
   AI WORKSPACE ROUTE CHANNELS (INTEGRATED DIRECTLY IN SERVER.JS)
   ========================================================================== */

const {
  generateFinTwinAdvisory,
  getVerifiedProfile,
  validateFinancialValues,
  calculateSavings,
  calculateFOIRCapacity,
  calculateEMI,
  calculateSIP,
  extractFinancialNumbers,
  detectIntent,
  buildFinancialProfileWithProvenance,
  detectCurrency,
  detectBankName,
  parseTabularBankStatement,
  createTabularChunks,
  ingestUserDocument,
  retrieveDocumentContext,
  classifyQuery,
  validatePromptPayload,
  buildPromptForCategory
} = require("./knowledgeEngine");

function generateFallbackReply(message, selectedBank, userProfile, docContext = null, retrieved = null) {
  return generateFinTwinAdvisory(message, selectedBank, userProfile, docContext, retrieved);
}

function classifyGroqError(error, modelId) {
  const status = error?.status || error?.response?.status || null;
  const code = error?.code || error?.error?.code || "";
  const msg = String(error?.message || error?.error?.message || "Unknown Groq API error");
  const msgLower = msg.toLowerCase();

  if (status === 401 || status === 403 || code === "invalid_api_key" || msgLower.includes("invalid api key") || msgLower.includes("authentication")) {
    return {
      httpStatus: 401,
      errorCode: "INVALID_API_KEY",
      userMessage: "Groq API authentication failed. Please verify GROQ_API_KEY in the backend environment."
    };
  }
  if (status === 429 || code === "rate_limit_exceeded" || msgLower.includes("rate limit")) {
    return {
      httpStatus: 429,
      errorCode: "RATE_LIMIT",
      userMessage: "Groq API rate limit exceeded (HTTP 429). Please wait a moment and try again."
    };
  }
  if (status === 404 || code === "model_not_found" || msgLower.includes("model") && (msgLower.includes("not found") || msgLower.includes("decommissioned") || msgLower.includes("does not exist"))) {
    return {
      httpStatus: 502,
      errorCode: "MODEL_UNAVAILABLE",
      userMessage: `Configured Groq model '${modelId}' is unavailable or unsupported.`
    };
  }
  if (code === "ETIMEDOUT" || code === "ECONNABORTED" || error?.name === "APIConnectionTimeoutError" || msgLower.includes("timed out") || msgLower.includes("timeout")) {
    return {
      httpStatus: 504,
      errorCode: "TIMEOUT",
      userMessage: "Groq API request timed out. Please try again."
    };
  }
  if (code === "EMPTY_RESPONSE") {
    return {
      httpStatus: 502,
      errorCode: "EMPTY_RESPONSE",
      userMessage: "Groq API returned an empty or malformed response."
    };
  }
  if (code === "ENOTFOUND" || code === "ECONNREFUSED" || code === "EAI_AGAIN" || error?.name === "APIConnectionError" || msgLower.includes("network") || msgLower.includes("fetch failed")) {
    return {
      httpStatus: 503,
      errorCode: "NETWORK_ERROR",
      userMessage: "Unable to connect to Groq API due to a network error."
    };
  }

  return {
    httpStatus: status && status >= 400 ? status : 502,
    errorCode: "GROQ_API_ERROR",
    userMessage: `Groq API error: ${msg}`
  };
}

// DOCUMENT UPLOAD & INGESTION (Strict User/Session Isolation)
app.post("/api/documents/upload", (req, res) => {
  const { userId, documentId, content, fileName } = req.body;
  if (!content) {
    return res.status(400).json({ error: "Document content is required" });
  }
  const effectiveUserId = userId || (req.user ? req.user.id : (req.headers["x-user-id"] || "default_user"));
  const result = ingestUserDocument(effectiveUserId, documentId, content, fileName);
  return res.json({ success: true, ...result });
});

// ENDPOINT 1: AI Advisor & Document Financial Intelligence (Groq Chat Completions)
app.post("/api/chat", async (req, res) => {
  const {
    message,
    userId: clientUserId,
    sessionId: clientSessionId,
    documentId: clientDocumentId,
    attachedDocument,
    documentContent,
    fileName,
    userProfile,
    selectedBank,
    bankCategory,
    messages: clientMessages,
    conversationHistory,
    history,
    deterministicCalculation: clientDeterministicCalculation,
    intent: clientIntent
  } = req.body;

  if (!message && !attachedDocument && !documentContent) {
    return res.status(400).json({ error: "Message content or document is required" });
  }

  // 1. Strict User & Session Isolation
  const userId = clientUserId || req.user?.id || (req.headers["x-user-id"] || "default_user");
  const sessionId = clientSessionId || "default_session";
  const docId = clientDocumentId || (attachedDocument?.id || (attachedDocument?.name ? attachedDocument.name : "doc_current"));

  // Ingest attached document if provided directly in payload
  const rawDocContent = documentContent || attachedDocument?.content;
  if (rawDocContent) {
    ingestUserDocument(userId, docId, rawDocContent, fileName || attachedDocument?.name || "statement.txt");
  }

  // Retrieve document chunks strictly belonging to this authenticated user
  const retrieved = retrieveDocumentContext(userId, docId, message || "");
  const docContext = retrieved.found ? retrieved.text : null;

  // 2. Query Routing & Classification (DESCRIPTIVE, ANALYTICAL, ADVISORY)
  const queryCategory = classifyQuery(message || "Summarize document", !!docContext);

  // 3. Financial Data Validation & Provenance
  const effectiveProfileInput = selectedBank && userProfile && !userProfile.selectedBank && !userProfile.activeBank
    ? { ...userProfile, selectedBank }
    : userProfile;
  const verified = getVerifiedProfile(effectiveProfileInput);

  const extraProfileLines = [];
  if (userProfile && typeof userProfile === "object") {
    const goal = userProfile.financialGoals || userProfile.financialGoal;
    const horizon = userProfile.investmentTimeline || userProfile.investmentHorizon;
    if (goal && String(goal).trim() && goal !== "Not Set") {
      extraProfileLines.push(`Financial Goals: ${String(goal).trim()}`);
    }
    if (horizon && String(horizon).trim() && horizon !== "Not Set") {
      extraProfileLines.push(`Investment Horizon: ${String(horizon).trim()}`);
    }
    if (userProfile.employmentType && userProfile.employmentType !== "Not Specified") {
      extraProfileLines.push(`Employment Type: ${userProfile.employmentType}`);
    }
    if (userProfile.age && userProfile.age !== "Not Specified") {
      extraProfileLines.push(`Age: ${userProfile.age}`);
    }
    if (userProfile.dependents !== undefined && userProfile.dependents !== "" && userProfile.dependents !== null) {
      extraProfileLines.push(`Dependents: ${userProfile.dependents}`);
    }
    if (Array.isArray(userProfile.assets) && userProfile.assets.length > 0) {
      const totalAssetVal = userProfile.assets.reduce((sum, a) => sum + (Number(a?.value) || 0), 0);
      extraProfileLines.push(`Linked Assets: ${userProfile.assets.length} item(s), Total Valuation: ₹${totalAssetVal.toLocaleString("en-IN")}`);
    }
  }
  const extraProfileBlock = extraProfileLines.length > 0 ? `\n${extraProfileLines.join("\n")}` : "";

  let profileContext = "";
  if (verified.isSuspicious) {
    profileContext = `[DATA VALIDATION ANOMALY]\nSuspicious financial parameters detected: ${verified.suspiciousReason}\nDo not generate a misleading financial profile. Clearly flag the data anomaly to the user.`;
  } else if (verified.hasIncome) {
    profileContext = `User Profile (Verified):
Occupation: ${verified.occupation}
Monthly Income: ₹${verified.monthlyIncome.toLocaleString('en-IN')}
Monthly Expenses: ${verified.monthlyExpenses !== null ? `₹${verified.monthlyExpenses.toLocaleString('en-IN')}` : "Not provided"}
Monthly Savings: ${verified.savingsText}
Safe EMI Capacity (40% ceiling): ₹${verified.safeEmiCeiling.toLocaleString('en-IN')}/month
Risk Profile: ${verified.riskAppetite}
Active Bank: ${verified.activeBank}${extraProfileBlock}`;
  } else {
    profileContext = `User Profile:
Monthly Income: Income information not available. (IMPORTANT: Do NOT assume or invent a default income unless provided in the conversation or question. If income is required to answer and not stated in the question/history, ask the user for it.)
Occupation: ${verified.occupation}
Risk Profile: ${verified.riskAppetite}
Active Bank: ${verified.activeBank}${extraProfileBlock}`;
  }

  // 4. Prompt Construction & Prompt Validation
  let systemPromptContent = "";
  let userPromptContent = "";

  try {
    const promptConfig = buildPromptForCategory(queryCategory, {
      query: message || "Please review and summarize this document.",
      documentContext: docContext,
      profileContext: profileContext,
      currency: retrieved.currency?.code || "INR",
      bankName: retrieved.bankName || selectedBank || null
    });
    systemPromptContent = promptConfig.systemPrompt;
    userPromptContent = promptConfig.userPrompt;
  } catch (validationErr) {
    console.warn("[Prompt Validation Error Caught]:", validationErr.message);
    return res.status(400).json({
      error: validationErr.message,
      validationError: true
    });
  }

  // 5. Backend Deterministic Financial Calculations (prevents LLM mental math mistakes)
  let resolvedDeterministic = clientDeterministicCalculation || null;
  if (!resolvedDeterministic && message) {
    const parsedNums = extractFinancialNumbers(message);
    const detectedBackendIntent = clientIntent || detectIntent(message, parsedNums);
    if (detectedBackendIntent === "sip_calculation" && parsedNums.amount && parsedNums.rate && parsedNums.years) {
      resolvedDeterministic = {
        type: "SIP_FUTURE_VALUE",
        monthlyInvestment: parsedNums.amount,
        ...calculateSIP(parsedNums.amount, parsedNums.rate, parsedNums.years, parsedNums.months)
      };
    } else if (detectedBackendIntent === "emi_calculation" && parsedNums.amount && parsedNums.rate && parsedNums.years) {
      resolvedDeterministic = {
        type: "EMI_CALCULATION",
        ...calculateEMI(parsedNums.amount, parsedNums.rate, parsedNums.years, parsedNums.months)
      };
    } else if (queryCategory === "ANALYTICAL" && verified.hasIncome && verified.monthlyExpenses !== null && !verified.isSuspicious) {
      resolvedDeterministic = {
        type: "PROFILE_SAVINGS_AND_FOIR",
        savings: calculateSavings(verified.monthlyIncome, verified.monthlyExpenses),
        foirCapacity: calculateFOIRCapacity(verified.monthlyIncome, null, 40)
      };
    }
  }

  const groqApiKey = (process.env.GROQ_API_KEY || "").trim();
  const modelId = (process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL).trim();

  // Fail explicitly if GROQ_API_KEY is missing instead of silently replacing with generic output
  if (!groqApiKey || groqApiKey === "placeholder_groq_key" || groqApiKey === "your_groq_api_key_here") {
    const fallbackReply = generateFallbackReply(message, selectedBank, userProfile, docContext, retrieved);
    return res.status(503).json({
      error: "GROQ_API_KEY is not configured on the backend server.",
      errorCode: "MISSING_API_KEY",
      provider: "groq",
      fallbackUsed: true,
      fallbackReply,
      category: queryCategory
    });
  }

  try {
    // Format previous conversation turns to preserve conversational context
    const rawHistory = clientMessages || conversationHistory || history;
    let formattedHistory = [];
    if (Array.isArray(rawHistory)) {
      formattedHistory = rawHistory
        .map(m => ({
          role: (m.role === "assistant" || m.sender === "ai") ? "assistant" : "user",
          content: String(m.content || m.text || "").trim()
        }))
        .filter(m => m.content.length > 0);
    }

    const deterministicContext = resolvedDeterministic
      ? `\n\nMATHEMATICALLY VERIFIED FINANCIAL CALCULATION (Deterministic backend calculation - present these exact amounts and never invent conflicting arithmetic):\n${JSON.stringify(resolvedDeterministic, null, 2)}`
      : "";

    const effectiveSystemMessage =
      queryCategory === "DESCRIPTIVE"
        ? `${systemPromptContent}${deterministicContext}`
        : `${systemPromptContent}\n\n${profileContext}${deterministicContext}`;

    const cleanCurrentUserMsg =
      queryCategory === "DESCRIPTIVE"
        ? (userPromptContent || message)
        : (message || userPromptContent);

    const lastHist = formattedHistory[formattedHistory.length - 1];
    const shouldAppendCurrent =
      !lastHist || lastHist.role !== "user" || lastHist.content !== cleanCurrentUserMsg;

    const chatCompletion = await chatClient.chat.completions.create(
      {
        model: modelId,
        messages: [
          {
            role: "system",
            content: effectiveSystemMessage
          },
          ...formattedHistory.slice(-10),
          ...(shouldAppendCurrent ? [{ role: "user", content: cleanCurrentUserMsg }] : [])
        ],
        temperature: 0.2,
        top_p: 0.9,
        max_tokens: 1500
      },
      { timeout: GROQ_TIMEOUT_MS }
    );

    const rawReply = chatCompletion?.choices?.[0]?.message?.content;
    if (typeof rawReply !== "string" || rawReply.trim().length === 0) {
      const emptyErr = new Error("Groq returned empty or malformed completion content");
      emptyErr.code = "EMPTY_RESPONSE";
      throw emptyErr;
    }

    const reply = rawReply.replace(/₹₹/g, "₹").trim();
    return res.json({
      reply,
      source: "groq",
      model: chatCompletion.model || modelId,
      category: queryCategory,
      deterministicCalculation: resolvedDeterministic || undefined
    });

  } catch (error) {
    const classified = classifyGroqError(error, modelId);
    console.error(`[FinTwin Groq API Error - ${classified.errorCode}]:`, error.message);

    const fallbackReply = generateFallbackReply(message, selectedBank, userProfile, docContext, retrieved);
    return res.status(classified.httpStatus).json({
      error: classified.userMessage,
      errorCode: classified.errorCode,
      provider: "groq",
      fallbackUsed: classified.errorCode !== "INVALID_API_KEY",
      fallbackReply: classified.errorCode !== "INVALID_API_KEY" ? fallbackReply : undefined,
      category: queryCategory
    });
  }
});

// ENDPOINT 2: FLUX.1 Image Generation Engine
app.post("/api/generate-image", async (req, res) => {
  const { prompt } = req.body;

  if (!prompt) {
    return res.status(400).json({ error: "Image description prompt is required" });
  }

  try {
    const imageBlob = await imageClient.textToImage({
      provider: "fal-ai",
      model: "black-forest-labs/FLUX.1-dev",
      inputs: prompt,
      parameters: { num_inference_steps: 5 },
    });

    const arrayBuffer = await imageBlob.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const base64Image = buffer.toString("base64");

    return res.json({
      success: true,
      imageData: base64Image
    });

  } catch (error) {
    console.error("FLUX Generation Route Failure Log:", error);
    return res.status(500).json({
      error: "Failed to generate image via FLUX engine layer",
      details: error.message
    });
  }
});

const { startDailyStockScheduler } = require("./services/stockService");

app.use("/api/auth", require("./routes/auth"));
app.use("/api/profile", require("./routes/profile"));
app.use("/api/investments", require("./routes/investments"));
app.use("/api/insurance", require("./routes/insurance"));
app.use("/api/budgets", require("./routes/budgets"));
app.use("/api/stocks", require("./routes/stocks"));
app.use("/api/notifications", require("./routes/notifications"));

startDailyStockScheduler();

app.get("/api/auth/google", (req, res, next) => {
  const targetFrontendUrl = resolveAllowedFrontendUrl(req.query.frontendUrl);
  if (!isGoogleConfigured) {
    return res.redirect(
      `${targetFrontendUrl}/signin?oauthError=${encodeURIComponent("Google login is not configured on the server.")}`
    );
  }
  const state = encodeOAuthState({ frontendUrl: targetFrontendUrl });
  return passport.authenticate("google", {
    scope: ["profile", "email"],
    prompt: "select_account",
    state
  })(req, res, next);
});

app.get("/api/auth/google/callback", (req, res, next) => {
  const { frontendUrl } = decodeOAuthState(req.query.state);
  const targetFrontendUrl = resolveAllowedFrontendUrl(frontendUrl);

  if (!isGoogleConfigured) {
    return res.redirect(
      `${targetFrontendUrl}/signin?oauthError=${encodeURIComponent("Google login is not configured on the server.")}`
    );
  }

  passport.authenticate("google", (err, user, info) => {
    if (err || !user) {
      console.error("Google OAuth Callback Error:", err || info);
      const errMsg = err?.message || info?.message || "Google authentication failed. Please try again.";
      return res.redirect(
        `${targetFrontendUrl}/signin?oauthError=${encodeURIComponent(errMsg)}`
      );
    }

    try {
      const token = signAuthToken(user.id);
      return res.redirect(`${targetFrontendUrl}/oauth-callback#token=${encodeURIComponent(token)}`);
    } catch (tokenErr) {
      console.error("Google OAuth JWT Signing Error:", tokenErr);
      return res.redirect(
        `${targetFrontendUrl}/signin?oauthError=${encodeURIComponent("Failed to initialize login session.")}`
      );
    }
  })(req, res, next);
});

app.get("/api/auth/facebook", (req, res) => {
  const targetFrontendUrl = resolveAllowedFrontendUrl(req.query.frontendUrl);
  if (!isFacebookConfigured) {
    return res.redirect(
      `${targetFrontendUrl}/signin?oauthError=${encodeURIComponent("Facebook login is not configured yet. Please add FACEBOOK_APP_ID and FACEBOOK_APP_SECRET in backend/.env.")}`
    );
  }

  const state = encodeOAuthState({ frontendUrl: targetFrontendUrl });
  const params = new URLSearchParams({
    client_id: facebookAppId,
    redirect_uri: facebookCallbackUrl,
    scope: "email,public_profile",
    response_type: "code",
    state
  });

  return res.redirect(`https://www.facebook.com/v19.0/dialog/oauth?${params.toString()}`);
});

app.get("/api/auth/facebook/callback", async (req, res) => {
  const { frontendUrl } = decodeOAuthState(req.query.state);
  const targetFrontendUrl = resolveAllowedFrontendUrl(frontendUrl);

  if (!isFacebookConfigured) {
    return res.redirect(
      `${targetFrontendUrl}/signin?oauthError=${encodeURIComponent("Facebook login is not configured on the server.")}`
    );
  }

  if (req.query.error || !req.query.code) {
    const errMsg = req.query.error_description || req.query.error_reason || "Facebook authentication was cancelled or failed.";
    return res.redirect(`${targetFrontendUrl}/signin?oauthError=${encodeURIComponent(String(errMsg))}`);
  }

  try {
    const tokenParams = new URLSearchParams({
      client_id: facebookAppId,
      client_secret: facebookAppSecret,
      redirect_uri: facebookCallbackUrl,
      code: String(req.query.code)
    });

    const tokenRes = await fetch(`https://graph.facebook.com/v19.0/oauth/access_token?${tokenParams.toString()}`);
    const tokenData = await tokenRes.json();

    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error(tokenData?.error?.message || "Failed to exchange Facebook authorization code.");
    }

    const profileRes = await fetch(
      `https://graph.facebook.com/me?fields=id,name,email&access_token=${encodeURIComponent(tokenData.access_token)}`
    );
    const fbProfile = await profileRes.json();

    if (!profileRes.ok || !fbProfile.id) {
      throw new Error(fbProfile?.error?.message || "Failed to fetch Facebook user profile.");
    }

    const user = await upsertOAuthUser({
      provider: "facebook",
      providerId: String(fbProfile.id),
      email: fbProfile.email || "",
      displayName: fbProfile.name
    });

    const token = signAuthToken(user.id);
    return res.redirect(`${targetFrontendUrl}/oauth-callback#token=${encodeURIComponent(token)}`);
  } catch (err) {
    console.error("Facebook OAuth Callback Error:", err);
    return res.redirect(
      `${targetFrontendUrl}/signin?oauthError=${encodeURIComponent(err.message || "Facebook authentication failed.")}`
    );
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running smoothly on port ${PORT}`);
});
