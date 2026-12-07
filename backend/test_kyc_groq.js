/**
 * Simple KYC & Regulatory Accuracy Test Script for FinTwin AI Advisor (Groq API)
 * Run: node backend/test_kyc_groq.js
 */
const { spawn } = require("child_process");

const QUESTIONS = [
  "KYC",
  "What is C-KYC?",
  "Is PAN an OVD?",
  "Can I open a bank account with only Aadhaar OTP?",
  "SIP",
  "What is CIBIL score?",
  "PPF vs FD",
  "How is mutual fund gain taxed?",
  "What is UPI?"
];

async function sendQuestion(endpoint, question) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: question,
      userId: "kyc_test_user",
      sessionId: "kyc_test_session"
    })
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${data.error || JSON.stringify(data)}`);
  }
  return data;
}

async function runTests() {
  let srv = null;
  let endpoint = process.env.API_URL || "";

  if (!endpoint) {
    const testPort = 5165;
    endpoint = `http://127.0.0.1:${testPort}/api/chat`;
    srv = spawn("node", ["server.js"], {
      cwd: __dirname,
      env: { ...process.env, PORT: String(testPort) }
    });
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Backend startup timed out")), 10000);
      srv.stdout.on("data", (d) => {
        if (d.toString().includes(`port ${testPort}`)) {
          clearTimeout(timer);
          resolve();
        }
      });
      srv.stderr.on("data", (d) => process.stderr.write(d.toString()));
    });
  }

  try {
    for (const q of QUESTIONS) {
      console.log("\n============================================================");
      console.log(`QUESTION: ${q}`);
      console.log("============================================================");
      const result = await sendQuestion(endpoint, q);
      console.log(`[Model: ${result.model} | Source: ${result.source}]\n`);
      console.log(result.reply);
    }
  } finally {
    if (srv) srv.kill();
  }
}

runTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
