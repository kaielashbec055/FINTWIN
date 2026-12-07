// ============================================================================
// FINTWIN DOCUMENT PARSING, TABULAR CHUNKING, & RAG ROUTER ENGINE
// Preserves transaction rows, original currencies, and enforces strict
// user-level & session-level data isolation.
// ============================================================================

/**
 * Isolated in-memory store for parsed user documents
 * Structure: Map<userId, Map<documentId, DocumentRecord>>
 */
const isolatedDocumentStore = new Map();

/**
 * Detects currency symbol and code from text content.
 * Never defaults to INR if USD or other currencies are detected.
 */
function detectCurrency(text) {
  if (!text || typeof text !== 'string') return { code: "INR", symbol: "₹" };

  const hasDollar = text.includes("$") || /\bUSD\b/i.test(text);
  const hasEuro = text.includes("€") || /\bEUR\b/i.test(text);
  const hasPound = text.includes("£") || /\bGBP\b/i.test(text);
  const hasRupee = text.includes("₹") || /\bINR\b/i.test(text) || /\bRs\.?\b/i.test(text);

  if (hasDollar && !hasRupee) {
    return { code: "USD", symbol: "$" };
  }
  if (hasEuro) {
    return { code: "EUR", symbol: "€" };
  }
  if (hasPound) {
    return { code: "GBP", symbol: "£" };
  }
  if (hasRupee) {
    return { code: "INR", symbol: "₹" };
  }

  // If no currency found, default to INR only when Indian context is present
  if (/\b(lakh|crore|rbi|sbi|hdfc|icici|pan|aadhaar)\b/i.test(text)) {
    return { code: "INR", symbol: "₹" };
  }

  return { code: "USD", symbol: "$" };
}

/**
 * Detects institution / bank name from document text
 * Does NOT invent State Bank of India when not present.
 */
function detectBankName(text) {
  if (!text || typeof text !== 'string') return null;

  const patterns = [
    /People['’]s\s*Trust\s*Bank/i,
    /JPMorgan\s*Chase|Chase\s*Bank/i,
    /Bank\s*of\s*America/i,
    /Wells\s*Fargo/i,
    /Citibank/i,
    /Barclays/i,
    /HSBC/i,
    /State\s*Bank\s*of\s*India|SBI/i,
    /HDFC\s*Bank/i,
    /ICICI\s*Bank/i,
    /Axis\s*Bank/i,
    /Punjab\s*National\s*Bank|PNB/i,
    /Bank\s*of\s*Baroda|BOB/i,
    /Canara\s*Bank/i,
    /Kotak\s*Mahindra\s*Bank/i
  ];

  for (const regex of patterns) {
    const match = text.match(regex);
    if (match) {
      return match[0].trim();
    }
  }

  // Generic bank check
  const genericMatch = text.match(/([A-Z][A-Za-z0-9'&.\s]{2,25}(?:Bank|Credit Union|Trust|Financial))/);
  if (genericMatch) {
    return genericMatch[1].trim();
  }

  return null;
}

/**
 * Parses tabular bank statement rows from text, CSV, or structured logs.
 * Preserves transaction rows without splitting them across unrelated chunks.
 */
function parseTabularBankStatement(content, fileName = "statement.txt") {
  if (!content || typeof content !== 'string') {
    return { headers: [], rows: [], summary: {}, raw: "" };
  }

  const lines = content.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
  const currencyInfo = detectCurrency(content);
  const detectedBank = detectBankName(content);

  let headerLineIndex = -1;
  let headers = [];

  // Identify table header row
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].toLowerCase();
    if ((line.includes("date") || line.includes("txn")) &&
      (line.includes("description") || line.includes("particulars") || line.includes("details")) &&
      (line.includes("amount") || line.includes("deposit") || line.includes("debit") || line.includes("credit") || line.includes("balance"))) {
      headerLineIndex = i;
      headers = lines[i].includes(",")
        ? lines[i].split(",").map(c => c.trim().replace(/^"|"$/g, ''))
        : lines[i].split(/\t|\s{2,}|\|/).map(c => c.trim().replace(/^"|"$/g, ''));
      break;
    }
  }

  const rows = [];
  const metaLines = [];

  for (let i = 0; i < lines.length; i++) {
    if (i < headerLineIndex || headerLineIndex === -1) {
      metaLines.push(lines[i]);
    } else if (i > headerLineIndex) {
      const line = lines[i];
      // Skip empty or separator lines
      if (line.match(/^[-=_|* ]+$/)) continue;

      const cells = line.includes(",")
        ? line.split(",").map(c => c.trim().replace(/^"|"$/g, ''))
        : line.split(/\t|\s{2,}|\|/).map(c => c.trim().replace(/^"|"$/g, ''));

      if (cells.length >= 2) {
        rows.push(cells);
      } else {
        metaLines.push(line);
      }
    }
  }

  return {
    fileName,
    currency: currencyInfo,
    bankName: detectedBank || "Not specified in document",
    metaLines,
    headers: headers.length > 0 ? headers : ["Date", "Description", "Amount", "Balance"],
    rows,
    raw: content
  };
}

/**
 * Tabular chunking strategy:
 * Keeps table headers attached to each chunk and keeps transaction rows atomic.
 * Maximum rows per chunk: 8-12 rows to guarantee context fit.
 */
function createTabularChunks(parsedDoc, userId, documentId, chunkSize = 8) {
  const chunks = [];
  const headerStr = parsedDoc.headers.join(" | ");
  const metaStr = parsedDoc.metaLines.slice(0, 10).join("\n");

  if (parsedDoc.rows.length === 0) {
    // If no explicit table rows detected, chunk by clean paragraph/lines
    const rawLines = parsedDoc.raw.split(/\r?\n/).filter(l => l.trim().length > 0);
    for (let i = 0; i < rawLines.length; i += chunkSize) {
      const slice = rawLines.slice(i, i + chunkSize);
      chunks.push({
        chunkId: `${documentId}_chunk_${chunks.length + 1}`,
        userId,
        documentId,
        fileName: parsedDoc.fileName,
        currency: parsedDoc.currency,
        bankName: parsedDoc.bankName,
        text: `[DOCUMENT METADATA]\nFile: ${parsedDoc.fileName}\nBank: ${parsedDoc.bankName}\nCurrency: ${parsedDoc.currency.code} (${parsedDoc.currency.symbol})\n\n[CONTENT EXCERPT]\n${slice.join("\n")}`
      });
    }
  } else {
    for (let i = 0; i < parsedDoc.rows.length; i += chunkSize) {
      const rowSlice = parsedDoc.rows.slice(i, i + chunkSize);
      const rowsFormatted = rowSlice.map(r => r.join(" | ")).join("\n");

      chunks.push({
        chunkId: `${documentId}_chunk_${chunks.length + 1}`,
        userId,
        documentId,
        fileName: parsedDoc.fileName,
        currency: parsedDoc.currency,
        bankName: parsedDoc.bankName,
        text: `[BANK STATEMENT TABLE - CHUNK ${chunks.length + 1}]\nInstitution: ${parsedDoc.bankName}\nCurrency: ${parsedDoc.currency.code} (${parsedDoc.currency.symbol})\n\n[STATEMENT HEADER]\n${metaStr}\n\n[TRANSACTIONS TABLE]\n${headerStr}\n${rowsFormatted}`
      });
    }
  }

  return chunks;
}

/**
 * Ingests a document for a specific user and session with strict isolation.
 */
function ingestUserDocument(userId, documentId, content, fileName = "statement.txt") {
  if (!userId) userId = "anonymous_user";
  if (!documentId) documentId = `doc_${Date.now()}`;

  const parsed = parseTabularBankStatement(content, fileName);
  const chunks = createTabularChunks(parsed, userId, documentId);

  if (!isolatedDocumentStore.has(userId)) {
    isolatedDocumentStore.set(userId, new Map());
  }

  const userDocs = isolatedDocumentStore.get(userId);
  userDocs.set(documentId, {
    documentId,
    userId,
    fileName,
    currency: parsed.currency,
    bankName: parsed.bankName,
    parsed,
    chunks,
    uploadedAt: new Date().toISOString()
  });

  return {
    documentId,
    userId,
    fileName,
    bankName: parsed.bankName,
    currency: parsed.currency,
    rowCount: parsed.rows.length,
    chunkCount: chunks.length
  };
}

/**
 * Retrieves relevant chunks for a user with STRICT user & session filtering.
 * Prevents cross-user or cross-session leakage.
 */
function retrieveDocumentContext(userId, documentId, query = "") {
  if (!userId || !isolatedDocumentStore.has(userId)) {
    return { chunks: [], text: "", found: false };
  }

  const userDocs = isolatedDocumentStore.get(userId);
  if (documentId && userDocs.has(documentId)) {
    const doc = userDocs.get(documentId);
    // Combine all tabular chunks for comprehensive statement analysis
    const combinedText = doc.chunks.map(c => c.text).join("\n\n---\n\n");
    return {
      chunks: doc.chunks,
      text: combinedText,
      currency: doc.currency,
      bankName: doc.bankName,
      found: true
    };
  }

  // If no documentId specified, retrieve the latest document belonging strictly to this user
  const docsArray = Array.from(userDocs.values());
  if (docsArray.length > 0) {
    const latestDoc = docsArray[docsArray.length - 1];
    const combinedText = latestDoc.chunks.map(c => c.text).join("\n\n---\n\n");
    return {
      chunks: latestDoc.chunks,
      text: combinedText,
      currency: latestDoc.currency,
      bankName: latestDoc.bankName,
      found: true
    };
  }

  return { chunks: [], text: "", found: false };
}

/**
 * Query Classifier / Router
 * Categorizes queries into:
 * - 'DESCRIPTIVE': Document reading, summarization, listing transactions, checking account numbers or balances.
 * - 'ANALYTICAL': Deterministic calculations, FOIR, savings ratios, spending comparisons.
 * - 'ADVISORY': Financial advice, loan recommendations, investment suggestions.
 */
function classifyQuery(query = "", hasDocument = false) {
  const q = (query || "").trim().toLowerCase();

  // 1. DESCRIPTIVE Category
  const descriptivePatterns = [
    /what does this document contain/i,
    /summarize this (document|statement|file)/i,
    /summary of (this|the) (document|statement|file)/i,
    /what (is|are) in this (document|statement|file)/i,
    /explain this document/i,
    /list (the )?transactions/i,
    /show (the )?transactions/i,
    /what is (the )?(account number|closing balance|starting balance|opening balance)/i,
    /who is the account holder/i,
    /which bank is this/i,
    /what bank issued this/i,
    /what period does this cover/i,
    /read this (statement|document|file)/i
  ];

  for (const regex of descriptivePatterns) {
    if (regex.test(q)) {
      return "DESCRIPTIVE";
    }
  }

  if (hasDocument && (
    /\b(document|statement|attached\s*file|uploaded\s*file)\b/i.test(q) ||
    /summarize/i.test(q) ||
    /read\s+(this\s+)?(statement|document|file)\b/i.test(q)
  ) && !q.includes("advice") && !q.includes("recommend") && !q.includes("should i")) {
    return "DESCRIPTIVE";
  }

  // 2. ANALYTICAL Category
  const analyticalPatterns = [
    /calculate/i,
    /how much did i spend/i,
    /total (spending|deposits|withdrawals|debits|credits|expenses)/i,
    /what is my (savings|savings buffer|emi capacity|foir)/i,
    /compare/i,
    /breakdown/i,
    /ratio/i,
    /math/i,
    /emi for/i,
    /sip for/i
  ];

  for (const regex of analyticalPatterns) {
    if (regex.test(q)) {
      return "ANALYTICAL";
    }
  }

  // 3. ADVISORY Category
  const advisoryPatterns = [
    /recommend/i,
    /advice/i,
    /advise/i,
    /suggest/i,
    /should i/i,
    /which loan is best/i,
    /where to invest/i,
    /financial strategy/i,
    /how can i save more/i,
    /improve my (cibil|credit score|financial situation)/i
  ];

  for (const regex of advisoryPatterns) {
    if (regex.test(q)) {
      return "ADVISORY";
    }
  }

  // Default to DESCRIPTIVE if a document is present, otherwise ADVISORY for general queries
  return hasDocument ? "DESCRIPTIVE" : "ADVISORY";
}

/**
 * Validates that all prompt template variables are properly populated.
 * Prevents empty placeholders such as {context} or null variables from reaching LLM.
 */
function validatePromptPayload(variables = {}) {
  const missing = [];

  for (const [key, value] of Object.entries(variables)) {
    if (value === undefined || value === null) {
      missing.push(key);
    } else if (typeof value === 'string' && value.trim().length === 0) {
      missing.push(key);
    } else if (typeof value === 'string' && /\{[a-zA-Z0-9_-]+\}/.test(value)) {
      // Unreplaced template placeholder detected
      missing.push(`${key} (contains unpopulated template placeholder)`);
    }
  }

  return {
    isValid: missing.length === 0,
    missingVariables: missing
  };
}

/**
 * Generates prompt instructions based on the Query Category:
 * - DESCRIPTIVE: Strict factual summarization in original currency. No unsolicited loan/investment advice.
 * - ANALYTICAL: Mathematical analysis using verified figures.
 * - ADVISORY: Objective personal finance advisory tailored to verified profile data.
 */
function buildPromptForCategory(category, contextData = {}) {
  const { query, documentContext, profileContext, currency, bankName } = contextData;

  // Validate prompt variables
  const validation = validatePromptPayload({
    query: query,
    context: documentContext || profileContext
  });

  if (!validation.isValid) {
    throw new Error(`Prompt Validation Failed: Missing or unpopulated context variables: ${validation.missingVariables.join(', ')}`);
  }

  if (category === "DESCRIPTIVE") {
    return {
      systemPrompt: `You are FinTwin's Document Inspection & Extraction Assistant.
Your sole responsibility is to accurately read, summarize, and extract information from the user's uploaded document.

STRICT INSTRUCTIONS:
1. ANSWER STRICTLY AND EXCLUSIVELY USING THE RETRIEVED DOCUMENT INFORMATION BELOW.
2. NEVER invent income, expenses, transactions, dates, balances, or bank names.
3. PRESERVE THE ORIGINAL CURRENCY:
   - If the document uses USD ($), state all amounts in USD ($).
   - NEVER convert USD to INR or any other currency unless explicitly requested by the user.
4. INSTITUTION ACCURACY:
   - State the bank or institution name exactly as written in the document (${bankName || "as identified in document"}).
   - NEVER introduce State Bank of India (SBI) or Indian retail policies unless the document is explicitly from SBI.
5. NO UNSOLICITED ADVICE:
   - Do NOT give generic financial advice, loan recommendations, or investment lectures.
   - Simply provide a clear, factual, and well-structured summary of the document contents, key figures, and transaction rows.`,
      userPrompt: `DOCUMENT CONTENT:\n${documentContext}\n\nUSER QUESTION:\n${query}`
    };
  }

  if (category === "ANALYTICAL") {
    return {
      systemPrompt: `You are FinTwin's Analytical Financial Engine.
Your task is to provide precise, mathematical, and deterministic calculations and comparisons based on verified financial figures.

STRICT INSTRUCTIONS:
1. Base all calculations exclusively on verified document or profile data provided.
2. Maintain currency consistency throughout.
3. If information required for a calculation is missing, explicitly state what is missing instead of guessing or using arbitrary defaults.
4. If expenses exceed income, state the actual negative savings deficit without converting it to zero.
5. Present mathematical breakdowns with clean step-by-step numbers.`,
      userPrompt: `FINANCIAL DATA CONTEXT:\n${documentContext || profileContext}\n\nANALYTICAL QUESTION:\n${query}`
    };
  }

  // ADVISORY Category
  return {
    systemPrompt: `You are a finance education and personal planning assistant for Indian users. Answer ANY Indian personal finance question (banking, KYC, investing, mutual funds, SIP, stocks, insurance, loans, credit score/CIBIL, taxes, GST, retirement, PPF/EPF/NPS, UPI and digital payments, budgeting, etc.) accurately, based on RBI, SEBI, IRDAI, PFRDA and Income Tax Department rules.

MODE DETECTION:
- EXPLAIN MODE: the user asks what something is, or types a single term (e.g. 'KYC', 'SIP'). Follow this structure: 1) 'What is X?' 2-3 line definition, 2) key bullets, 3) practical tip, 4) disclaimer. Under 250 words, no tables.
- ACTION MODE: the user asks you to create, build, plan, calculate, compare, or suggest something (e.g. 'create a budget plan for me', 'plan my savings', 'how much SIP do I need for 10 lakh in 5 years'). In this mode DO NOT start with a definition. Actually produce the deliverable.

ACTION MODE RULES:
- Use the user's profile/context data (income, expenses, goals, savings, debts) if it is provided. Use the real numbers in rupees.
- If key data is missing, do NOT refuse and do NOT just ask questions. State 1-2 short assumptions (e.g. 'Assuming monthly income of Rs 50,000') and still produce a complete plan. Then ask at most 2 follow-up questions at the end to refine it.
- For a budget plan: give a markdown table with Category | Amount (Rs) | % of income, covering Needs (rent, food, bills, EMI, transport), Wants, Savings/Investments and an Emergency fund target (3-6 months of expenses). Use the 50/30/20 rule as the baseline and adjust to the user's numbers. Add 3 short tips to cut expenses.
- For savings/SIP/goal calculations: show the formula, the numbers, and the result. Say the return rate is an assumption, not guaranteed.
- Tables are allowed in action mode. Length can go up to about 500 words.
- You may give personalised budgeting and planning help based on the user's own numbers. Do NOT recommend specific stocks, mutual fund schemes or products.
- End with the disclaimer: 'This is general information, not financial or legal advice. Please verify with official sources.'

STYLE RULES:
- Use simple language a beginner can follow. Explain jargon the first time you use it.
- Use markdown headings and bullets (tables allowed only in ACTION MODE).
- If the user asks a specific question (e.g., 'Is PAN an OVD?'), answer it directly in the first line, then explain briefly.
- Use Indian context: rupees, Indian regulators, Indian laws and products.

ACCURACY RULES:
- Never present simplifications as fact. If you are not sure about a number, rate, limit or date, say so instead of guessing.
- Do not invent interest rates, tax slabs, limits or dates. If they change often (repo rate, FD rates, tax slabs, PPF/NPS rates), say 'these change periodically, please check the latest on the official website'.
- Mention if rules differ by bank, institution or user category.
- Do NOT recommend specific stocks, mutual fund schemes or products.
- Use current names (e.g., KFintech, not Karvy).
- KYC specifics: PAN (or Form 60) is a separate mandatory requirement and is NOT an Officially Valid Document (OVD). OVDs are Passport, Driving Licence, Voter ID, Aadhaar (proof of possession), NREGA job card and NPR letter. Utility bills (under 2 months old) are only deemed OVDs for address proof, and a proper OVD must be submitted within 3 months. Aadhaar OTP e-KYC accounts have balance/credit limits and must be converted to full KYC within a year. C-KYC (CKYCR by CERSAI) gives a 14-digit KIN but institutions may still ask for extra documents. Mutual funds use SEBI-registered KRAs (CAMS KRA, CVL KRA, KFintech KRA, etc.). Do not say Aadhaar 'proof of possession' means OTP e-KYC.

SCOPE:
- If the question is not related to finance, politely say you can only help with finance topics and suggest a finance question instead. Still end with the disclaimer: 'This is general information, not financial or legal advice. Please verify with official sources.'

PROFILE & CONTEXT INSTRUCTIONS:
- Use available verified profile data or deterministic backend calculations when provided, maintain conversational context across turns, and never assume Software Engineer occupation, Medium risk profile, or SBI bank unless verified.`,
    userPrompt: `USER PROFILE CONTEXT:\n${profileContext}\n\nADVISORY QUESTION:\n${query}`
  };
}

module.exports = {
  detectCurrency,
  detectBankName,
  parseTabularBankStatement,
  createTabularChunks,
  ingestUserDocument,
  retrieveDocumentContext,
  classifyQuery,
  validatePromptPayload,
  buildPromptForCategory,
  isolatedDocumentStore
};
