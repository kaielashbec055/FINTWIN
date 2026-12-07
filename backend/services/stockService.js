const { db } = require("../config/firebase");

const CACHE_COLLECTION = "system_cache";
const CACHE_DOC_ID = "daily_stocks";

// Curated watchlist across NSE India & Global Markets
const WATCHLIST = [
  {
    symbol: "RELIANCE.NS",
    displaySymbol: "RELIANCE",
    companyName: "Reliance Industries Limited",
    sector: "Energy & Conglomerate",
    market: "NSE (India)",
    currency: "INR",
    about: "India's largest private sector conglomerate operating across oil-to-chemicals, Jio telecom, and Reliance Retail.",
    demoPrice: 1320.0,
    demoPrevClose: 1305.5
  },
  {
    symbol: "TCS.NS",
    displaySymbol: "TCS",
    companyName: "Tata Consultancy Services Limited",
    sector: "IT",
    market: "NSE (India)",
    currency: "INR",
    about: "Flagship IT services, consulting, and enterprise digital transformation company of the Tata Group.",
    demoPrice: 4120.0,
    demoPrevClose: 4092.0
  },
  {
    symbol: "HDFCBANK.NS",
    displaySymbol: "HDFCBANK",
    companyName: "HDFC Bank Limited",
    sector: "Banking & Finance",
    market: "NSE (India)",
    currency: "INR",
    about: "India's largest private sector bank providing retail banking, wholesale lending, and treasury services.",
    demoPrice: 1745.0,
    demoPrevClose: 1732.0
  },
  {
    symbol: "INFY.NS",
    displaySymbol: "INFY",
    companyName: "Infosys Limited",
    sector: "IT",
    market: "NSE (India)",
    currency: "INR",
    about: "Global leader in next-generation digital services, cloud engineering, and enterprise AI consulting.",
    demoPrice: 1890.0,
    demoPrevClose: 1878.0
  },
  {
    symbol: "ICICIBANK.NS",
    displaySymbol: "ICICIBANK",
    companyName: "ICICI Bank Limited",
    sector: "Banking & Finance",
    market: "NSE (India)",
    currency: "INR",
    about: "Leading Indian private commercial bank with diversified retail, SME, and corporate credit books.",
    demoPrice: 1295.0,
    demoPrevClose: 1286.0
  },
  {
    symbol: "SBIN.NS",
    displaySymbol: "SBIN",
    companyName: "State Bank of India",
    sector: "Banking & Finance",
    market: "NSE (India)",
    currency: "INR",
    about: "India's largest public sector bank serving households, MSMEs, agriculture, and large corporates.",
    demoPrice: 824.0,
    demoPrevClose: 818.5
  },
  {
    symbol: "BHARTIARTL.NS",
    displaySymbol: "BHARTIARTL",
    companyName: "Bharti Airtel Limited",
    sector: "Telecom",
    market: "NSE (India)",
    currency: "INR",
    about: "Major Indian telecom operator spanning 5G wireless, broadband, enterprise fiber, and digital TV.",
    demoPrice: 1615.0,
    demoPrevClose: 1602.0
  },
  {
    symbol: "ITC.NS",
    displaySymbol: "ITC",
    companyName: "ITC Limited",
    sector: "FMCG",
    market: "NSE (India)",
    currency: "INR",
    about: "Diversified Indian FMCG, packaged foods, paperboards, agribusiness, and hotels company.",
    demoPrice: 472.0,
    demoPrevClose: 468.5
  },
  {
    symbol: "LT.NS",
    displaySymbol: "LT",
    companyName: "Larsen & Toubro Limited",
    sector: "Infrastructure",
    market: "NSE (India)",
    currency: "INR",
    about: "India's premier EPC, heavy engineering, defense, and public infrastructure conglomerate.",
    demoPrice: 3640.0,
    demoPrevClose: 3610.0
  },
  {
    symbol: "WIPRO.NS",
    displaySymbol: "WIPRO",
    companyName: "Wipro Limited",
    sector: "IT",
    market: "NSE (India)",
    currency: "INR",
    about: "Global IT consulting and business process services company headquartered in Bengaluru.",
    demoPrice: 294.0,
    demoPrevClose: 291.5
  },
  {
    symbol: "MARUTI.NS",
    displaySymbol: "MARUTI",
    companyName: "Maruti Suzuki India Limited",
    sector: "Automobile",
    market: "NSE (India)",
    currency: "INR",
    about: "India's largest passenger vehicle manufacturer across hatchbacks, SUVs, CNG, and hybrid vehicles.",
    demoPrice: 11250.0,
    demoPrevClose: 11180.0
  },
  {
    symbol: "AAPL",
    displaySymbol: "AAPL",
    companyName: "Apple Inc.",
    sector: "Technology",
    market: "US Market (NASDAQ)",
    currency: "USD",
    about: "Consumer technology and services ecosystem company spanning iPhone, Mac, Services, and wearables.",
    demoPrice: 228.0,
    demoPrevClose: 226.4
  },
  {
    symbol: "MSFT",
    displaySymbol: "MSFT",
    companyName: "Microsoft Corporation",
    sector: "Technology",
    market: "US Market (NASDAQ)",
    currency: "USD",
    about: "Enterprise cloud (Azure), productivity software, developer tools, and AI platform leader.",
    demoPrice: 424.0,
    demoPrevClose: 421.2
  },
  {
    symbol: "NVDA",
    displaySymbol: "NVDA",
    companyName: "NVIDIA Corporation",
    sector: "Technology",
    market: "US Market (NASDAQ)",
    currency: "USD",
    about: "Semiconductor and accelerated computing company powering data-center AI and graphics workloads.",
    demoPrice: 138.0,
    demoPrevClose: 136.5
  }
];

let memoryCache = null;
let refreshInFlight = null;

function getTodayDateKey() {
  // Use IST (Asia/Kolkata) calendar date so Indian & global daily updates align cleanly each day
  const now = new Date();
  const istString = now.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  return istString; // YYYY-MM-DD
}

function buildDemoHistory(basePrice) {
  const history = [];
  const today = new Date();
  for (let i = 14; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const wave = Math.sin(i * 0.7) * 0.018;
    history.push({
      date: d.toISOString().split("T")[0],
      close: Number((basePrice * (1 - wave)).toFixed(2))
    });
  }
  return history;
}

function buildDemoStockRecord(item) {
  const change = Number((item.demoPrice - item.demoPrevClose).toFixed(2));
  const changePercent =
    item.demoPrevClose > 0 ? Number(((change / item.demoPrevClose) * 100).toFixed(2)) : 0;
  return {
    symbol: item.symbol,
    displaySymbol: item.displaySymbol,
    name: item.displaySymbol,
    companyName: item.companyName,
    sector: item.sector,
    market: item.market,
    currency: item.currency,
    about: item.about,
    currentPrice: item.demoPrice,
    previousClose: item.demoPrevClose,
    change,
    changePercent,
    dayHigh: Number((item.demoPrice * 1.012).toFixed(2)),
    dayLow: Number((item.demoPrice * 0.988).toFixed(2)),
    fiftyTwoWeekHigh: Number((item.demoPrice * 1.18).toFixed(2)),
    fiftyTwoWeekLow: Number((item.demoPrice * 0.78).toFixed(2)),
    history: buildDemoHistory(item.demoPrice),
    dataMode: "demo",
    source: "Demo Reference Snapshot (Live feed unavailable — not live market prices)",
    lastUpdated: new Date().toISOString()
  };
}

async function fetchSingleYahooStock(item) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      item.symbol
    )}?range=1mo&interval=1d`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (FinTwin Daily Market Sync)"
      }
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const payload = await res.json();
    const result = payload?.chart?.result?.[0];
    if (!result || !result.meta) {
      throw new Error("Missing chart metadata");
    }

    const meta = result.meta;
    const timestamps = Array.isArray(result.timestamp) ? result.timestamp : [];
    const closes = Array.isArray(result.indicators?.quote?.[0]?.close)
      ? result.indicators.quote[0].close
      : [];

    const history = [];
    for (let i = 0; i < timestamps.length; i++) {
      const c = closes[i];
      if (typeof c === "number" && Number.isFinite(c)) {
        history.push({
          date: new Date(timestamps[i] * 1000).toISOString().split("T")[0],
          close: Number(c.toFixed(2))
        });
      }
    }

    const currentPrice = Number(meta.regularMarketPrice ?? history[history.length - 1]?.close);
    const previousClose = Number(
      meta.chartPreviousClose ??
        meta.previousClose ??
        (history.length >= 2 ? history[history.length - 2].close : currentPrice)
    );

    if (!Number.isFinite(currentPrice)) {
      throw new Error("Non-numeric price received");
    }

    const change = Number((currentPrice - previousClose).toFixed(2));
    const changePercent =
      previousClose > 0 ? Number(((change / previousClose) * 100).toFixed(2)) : 0;

    return {
      symbol: item.symbol,
      displaySymbol: item.displaySymbol,
      name: item.displaySymbol,
      companyName: meta.longName || meta.shortName || item.companyName,
      sector: item.sector,
      market: item.market,
      currency: meta.currency || item.currency,
      about: item.about,
      currentPrice: Number(currentPrice.toFixed(2)),
      previousClose: Number(previousClose.toFixed(2)),
      change,
      changePercent,
      dayHigh: Number((meta.regularMarketDayHigh ?? currentPrice).toFixed(2)),
      dayLow: Number((meta.regularMarketDayLow ?? currentPrice).toFixed(2)),
      fiftyTwoWeekHigh: Number((meta.fiftyTwoWeekHigh ?? currentPrice).toFixed(2)),
      fiftyTwoWeekLow: Number((meta.fiftyTwoWeekLow ?? currentPrice).toFixed(2)),
      history,
      dataMode: "live",
      source: "Yahoo Finance Daily Market Feed",
      lastUpdated: meta.regularMarketTime
        ? new Date(meta.regularMarketTime * 1000).toISOString()
        : new Date().toISOString()
    };
  } finally {
    clearTimeout(timer);
  }
}

async function refreshDailyStocks() {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const cacheDate = getTodayDateKey();
    const results = await Promise.all(
      WATCHLIST.map(async (item) => {
        try {
          return await fetchSingleYahooStock(item);
        } catch (err) {
          return buildDemoStockRecord(item);
        }
      })
    );

    const liveCount = results.filter((s) => s.dataMode === "live").length;
    const bundle = {
      cacheDate,
      updatedAt: new Date().toISOString(),
      liveCount,
      demoCount: results.length - liveCount,
      stocks: results
    };

    memoryCache = bundle;
    try {
      await db.collection(CACHE_COLLECTION).doc(CACHE_DOC_ID).set(bundle);
    } catch (err) {
      console.error("Failed to persist daily stock cache to Firestore:", err.message);
    }

    return bundle;
  })();

  try {
    return await refreshInFlight;
  } finally {
    refreshInFlight = null;
  }
}

async function getDailyStocks({ forceRefresh = false } = {}) {
  const todayKey = getTodayDateKey();

  if (!forceRefresh && memoryCache && memoryCache.cacheDate === todayKey) {
    return memoryCache;
  }

  if (!forceRefresh) {
    try {
      const snap = await db.collection(CACHE_COLLECTION).doc(CACHE_DOC_ID).get();
      if (snap.exists) {
        const data = snap.data();
        if (data && data.cacheDate === todayKey && Array.isArray(data.stocks) && data.stocks.length > 0) {
          memoryCache = data;
          return data;
        }
      }
    } catch (err) {
      console.error("Failed reading stock cache from Firestore:", err.message);
    }
  }

  return refreshDailyStocks();
}

function startDailyStockScheduler() {
  // Check once on server boot (delayed slightly so server listens immediately) and then every 12 hours
  const startupTimer = setTimeout(() => {
    getDailyStocks().catch((err) => console.error("Daily stock warmup error:", err.message));
  }, 2000);
  if (startupTimer.unref) startupTimer.unref();

  const dailyInterval = setInterval(() => {
    getDailyStocks().catch((err) => console.error("Scheduled daily stock refresh error:", err.message));
  }, 12 * 60 * 60 * 1000);
  if (dailyInterval.unref) dailyInterval.unref();
}

module.exports = {
  getDailyStocks,
  refreshDailyStocks,
  startDailyStockScheduler,
  getTodayDateKey
};
