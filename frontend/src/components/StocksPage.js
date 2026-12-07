import React, { useState, useEffect, useMemo } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from "recharts";
import {
  TrendingUp,
  TrendingDown,
  Search,
  RefreshCw,
  Eye,
  X,
  Info,
  BarChart3,
  Globe
} from "lucide-react";
import { apiRequest } from "../utils/apiConfig";
import { useLanguage } from "../context/LanguageContext";
import "./StocksPage.css";

const formatStockPrice = (val, currency = "INR") => {
  const num = Number(val);
  if (!Number.isFinite(num)) return "—";
  const prefix = currency === "USD" ? "$" : "₹";
  return `${prefix}${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
};

const DEMO_STOCK_FALLBACK = [
  { symbol: "RELIANCE.NS", displaySymbol: "RELIANCE", companyName: "Reliance Industries Limited", sector: "Energy & Conglomerate", market: "NSE (India)", currency: "INR", currentPrice: 1320.0, previousClose: 1305.5, dayHigh: 1335.8, dayLow: 1304.1, fiftyTwoWeekHigh: 1557.6, fiftyTwoWeekLow: 1029.6, about: "India's largest private sector conglomerate operating across oil-to-chemicals, Jio telecom, and Reliance Retail." },
  { symbol: "TCS.NS", displaySymbol: "TCS", companyName: "Tata Consultancy Services Limited", sector: "IT", market: "NSE (India)", currency: "INR", currentPrice: 4120.0, previousClose: 4092.0, dayHigh: 4169.4, dayLow: 4070.5, fiftyTwoWeekHigh: 4861.6, fiftyTwoWeekLow: 3213.6, about: "Flagship IT services, consulting, and enterprise digital transformation company of the Tata Group." },
  { symbol: "HDFCBANK.NS", displaySymbol: "HDFCBANK", companyName: "HDFC Bank Limited", sector: "Banking & Finance", market: "NSE (India)", currency: "INR", currentPrice: 1745.0, previousClose: 1732.0, dayHigh: 1765.9, dayLow: 1724.1, fiftyTwoWeekHigh: 2059.1, fiftyTwoWeekLow: 1361.1, about: "India's largest private sector bank providing retail banking, wholesale lending, and treasury services." },
  { symbol: "INFY.NS", displaySymbol: "INFY", companyName: "Infosys Limited", sector: "IT", market: "NSE (India)", currency: "INR", currentPrice: 1890.0, previousClose: 1878.0, dayHigh: 1912.7, dayLow: 1867.3, fiftyTwoWeekHigh: 2230.2, fiftyTwoWeekLow: 1474.2, about: "Global leader in next-generation digital services, cloud engineering, and enterprise AI consulting." },
  { symbol: "ICICIBANK.NS", displaySymbol: "ICICIBANK", companyName: "ICICI Bank Limited", sector: "Banking & Finance", market: "NSE (India)", currency: "INR", currentPrice: 1295.0, previousClose: 1286.0, dayHigh: 1310.5, dayLow: 1279.5, fiftyTwoWeekHigh: 1528.1, fiftyTwoWeekLow: 1010.1, about: "Leading Indian private commercial bank with diversified retail, SME, and corporate credit books." },
  { symbol: "SBIN.NS", displaySymbol: "SBIN", companyName: "State Bank of India", sector: "Banking & Finance", market: "NSE (India)", currency: "INR", currentPrice: 824.0, previousClose: 818.5, dayHigh: 833.9, dayLow: 814.1, fiftyTwoWeekHigh: 972.3, fiftyTwoWeekLow: 642.7, about: "India's largest public sector bank serving households, MSMEs, agriculture, and large corporates." },
  { symbol: "BHARTIARTL.NS", displaySymbol: "BHARTIARTL", companyName: "Bharti Airtel Limited", sector: "Telecom", market: "NSE (India)", currency: "INR", currentPrice: 1615.0, previousClose: 1602.0, dayHigh: 1634.4, dayLow: 1595.6, fiftyTwoWeekHigh: 1905.7, fiftyTwoWeekLow: 1259.7, about: "Major Indian telecom operator spanning 5G wireless, broadband, enterprise fiber, and digital TV." },
  { symbol: "ITC.NS", displaySymbol: "ITC", companyName: "ITC Limited", sector: "FMCG", market: "NSE (India)", currency: "INR", currentPrice: 472.0, previousClose: 468.5, dayHigh: 477.7, dayLow: 466.3, fiftyTwoWeekHigh: 557.0, fiftyTwoWeekLow: 368.2, about: "Diversified Indian FMCG, packaged foods, paperboards, agribusiness, and hotels company." },
  { symbol: "LT.NS", displaySymbol: "LT", companyName: "Larsen & Toubro Limited", sector: "Infrastructure", market: "NSE (India)", currency: "INR", currentPrice: 3640.0, previousClose: 3610.0, dayHigh: 3683.7, dayLow: 3596.3, fiftyTwoWeekHigh: 4295.2, fiftyTwoWeekLow: 2839.2, about: "India's premier EPC, heavy engineering, defense, and public infrastructure conglomerate." },
  { symbol: "WIPRO.NS", displaySymbol: "WIPRO", companyName: "Wipro Limited", sector: "IT", market: "NSE (India)", currency: "INR", currentPrice: 294.0, previousClose: 291.5, dayHigh: 297.5, dayLow: 290.5, fiftyTwoWeekHigh: 346.9, fiftyTwoWeekLow: 229.3, about: "Global IT consulting and business process services company headquartered in Bengaluru." },
  { symbol: "MARUTI.NS", displaySymbol: "MARUTI", companyName: "Maruti Suzuki India Limited", sector: "Automobile", market: "NSE (India)", currency: "INR", currentPrice: 11250.0, previousClose: 11180.0, dayHigh: 11385.0, dayLow: 11115.0, fiftyTwoWeekHigh: 13275.0, fiftyTwoWeekLow: 8775.0, about: "India's largest passenger vehicle manufacturer across hatchbacks, SUVs, CNG, and hybrid vehicles." },
  { symbol: "AAPL", displaySymbol: "AAPL", companyName: "Apple Inc.", sector: "Technology", market: "US Market (NASDAQ)", currency: "USD", currentPrice: 228.0, previousClose: 226.4, dayHigh: 230.7, dayLow: 225.3, fiftyTwoWeekHigh: 269.0, fiftyTwoWeekLow: 177.8, about: "Consumer technology and services ecosystem company spanning iPhone, Mac, Services, and wearables." },
  { symbol: "MSFT", displaySymbol: "MSFT", companyName: "Microsoft Corporation", sector: "Technology", market: "US Market (NASDAQ)", currency: "USD", currentPrice: 424.0, previousClose: 421.2, dayHigh: 429.1, dayLow: 418.9, fiftyTwoWeekHigh: 500.3, fiftyTwoWeekLow: 330.7, about: "Enterprise cloud (Azure), productivity software, developer tools, and AI platform leader." },
  { symbol: "NVDA", displaySymbol: "NVDA", companyName: "NVIDIA Corporation", sector: "Technology", market: "US Market (NASDAQ)", currency: "USD", currentPrice: 138.0, previousClose: 136.5, dayHigh: 139.7, dayLow: 136.3, fiftyTwoWeekHigh: 162.8, fiftyTwoWeekLow: 107.6, about: "Semiconductor and accelerated computing company powering data-center AI and graphics workloads." }
].map((item) => {
  const change = Number((item.currentPrice - item.previousClose).toFixed(2));
  const changePercent = Number(((change / item.previousClose) * 100).toFixed(2));
  const history = Array.from({ length: 12 }, (_, idx) => {
    const d = new Date();
    d.setDate(d.getDate() - (11 - idx));
    return {
      date: d.toISOString().split("T")[0],
      close: Number((item.currentPrice * (1 - Math.sin(idx * 0.6) * 0.015)).toFixed(2))
    };
  });
  return {
    ...item,
    name: item.displaySymbol,
    change,
    changePercent,
    history,
    dataMode: "demo",
    source: "Demo Reference Snapshot (Offline Fallback — Not Live Prices)"
  };
});

const getAuthConfig = () => {
  const token = localStorage.getItem("token");
  const base = { timeout: 20000 };
  if (!token) return base;
  return {
    ...base,
    headers: {
      "x-auth-token": token,
      Authorization: `Bearer ${token}`
    }
  };
};

export default function StocksPage() {
  const { t } = useLanguage();
  const [stocks, setStocks] = useState([]);
  const [cacheMeta, setCacheMeta] = useState({
    cacheDate: "",
    updatedAt: "",
    liveCount: 0,
    demoCount: 0
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  // Search & filters
  const [searchQuery, setSearchQuery] = useState("");
  const [marketFilter, setMarketFilter] = useState("all");
  const [sectorFilter, setSectorFilter] = useState("all");
  const [selectedStock, setSelectedStock] = useState(null);

  const loadStocks = async (forceRefresh = false) => {
    if (forceRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError("");

    try {
      const res = forceRefresh
        ? await apiRequest("post", "/api/stocks/refresh", null, getAuthConfig())
        : await apiRequest("get", "/api/stocks", null, getAuthConfig());

      const data = res.data || {};
      const list = Array.isArray(data.stocks) && data.stocks.length > 0 ? data.stocks : DEMO_STOCK_FALLBACK;
      setStocks(list);
      setCacheMeta({
        cacheDate: data.cacheDate || "",
        updatedAt: data.updatedAt || "",
        liveCount: data.liveCount || 0,
        demoCount: data.demoCount ?? (data.liveCount > 0 ? 0 : list.length)
      });
    } catch (err) {
      console.error("Failed to fetch daily stocks:", err);
      const status = err.response?.status;
      setStocks(DEMO_STOCK_FALLBACK);
      setCacheMeta({
        cacheDate: new Date().toISOString().split("T")[0],
        updatedAt: new Date().toISOString(),
        liveCount: 0,
        demoCount: DEMO_STOCK_FALLBACK.length
      });
      setError(
        status === 401
          ? "Session authentication rejected — displaying Demo Data snapshot. Sign in again to refresh live market data."
          : "Could not reach backend live market feed — displaying Demo Data snapshot below (not live market prices)."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadStocks(false);
  }, []);

  const markets = useMemo(() => {
    return Array.from(new Set(stocks.map((s) => s.market).filter(Boolean)));
  }, [stocks]);

  const sectors = useMemo(() => {
    return Array.from(new Set(stocks.map((s) => s.sector).filter(Boolean))).sort();
  }, [stocks]);

  const filteredStocks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return stocks.filter((s) => {
      if (marketFilter !== "all" && s.market !== marketFilter) return false;
      if (sectorFilter !== "all" && s.sector !== sectorFilter) return false;
      if (q) {
        const hay = `${s.symbol} ${s.displaySymbol} ${s.companyName} ${s.sector}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [stocks, marketFilter, sectorFilter, searchQuery]);

  const marketHighlights = useMemo(() => {
    const gainers = stocks.filter((s) => Number(s.change) > 0).length;
    const losers = stocks.filter((s) => Number(s.change) < 0).length;
    const topGainer = [...stocks].sort((a, b) => (b.changePercent || 0) - (a.changePercent || 0))[0];
    return { gainers, losers, topGainer };
  }, [stocks]);

  return (
    <div className="stocks-page-container">
      {/* HEADER */}
      <div className="stk-header">
        <div>
          <h2>{t("stocks_title", "Stocks Market Explorer")}</h2>
          <p>
            {t(
              "stocks_subtitle",
              "Explore NSE India and global equities with daily updated market data, price movement, sector filters, and historical charts."
            )}
          </p>
        </div>

        <button
          type="button"
          className="stk-refresh-btn"
          onClick={() => loadStocks(true)}
          disabled={refreshing}
        >
          <RefreshCw size={16} className={refreshing ? "spin-icon" : ""} />
          <span>{refreshing ? "Refreshing..." : "Refresh Today's Data"}</span>
        </button>
      </div>

      {/* DAILY SYNC & DATA PROVENANCE BANNER */}
      {!loading && stocks.length > 0 && (
        <div className={`stk-source-banner ${cacheMeta.liveCount > 0 ? "live" : "demo"}`}>
          <Info size={17} />
          <span>
            {cacheMeta.liveCount > 0
              ? `Daily Market Feed synced for ${cacheMeta.cacheDate || "today"} (${cacheMeta.liveCount} live quotes${
                  cacheMeta.demoCount > 0 ? `, ${cacheMeta.demoCount} demo fallback` : ""
                }). Updated daily automatically. Read-only market research view.`
              : "Showing Demo Data snapshots because live market feed is currently unreachable. Demo Data does not represent real-time live market prices."}
            {cacheMeta.updatedAt && (
              <> • Last sync: {new Date(cacheMeta.updatedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</>
            )}
          </span>
        </div>
      )}

      {/* SUMMARY CARDS */}
      <div className="stk-summary-grid">
        <div className="stk-summary-card">
          <div className="stk-card-top">
            <span>Tracked Equities</span>
            <BarChart3 size={18} className="stk-icon-maroon" />
          </div>
          <h3>{stocks.length}</h3>
          <small>Daily Market Coverage</small>
        </div>

        <div className="stk-summary-card">
          <div className="stk-card-top">
            <span>Advancers Today</span>
            <TrendingUp size={18} className="stk-icon-green" />
          </div>
          <h3 className="text-green">{marketHighlights.gainers}</h3>
          <small>{marketHighlights.losers} Decliners</small>
        </div>

        <div className="stk-summary-card">
          <div className="stk-card-top">
            <span>Top Mover</span>
            <Globe size={18} className="stk-icon-blue" />
          </div>
          <h3>
            {marketHighlights.topGainer ? marketHighlights.topGainer.displaySymbol : "—"}
          </h3>
          <small className={marketHighlights.topGainer?.changePercent >= 0 ? "text-green" : "text-red"}>
            {marketHighlights.topGainer
              ? `${marketHighlights.topGainer.changePercent >= 0 ? "+" : ""}${marketHighlights.topGainer.changePercent}% (${formatStockPrice(
                  marketHighlights.topGainer.currentPrice,
                  marketHighlights.topGainer.currency
                )})`
              : "Awaiting data"}
          </small>
        </div>
      </div>

      {/* SEARCH & FILTERS */}
      <div className="stk-filters-bar">
        <div className="stk-search-box">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search by stock name, company, or symbol..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <select value={marketFilter} onChange={(e) => setMarketFilter(e.target.value)}>
          <option value="all">All Markets</option>
          {markets.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        <select value={sectorFilter} onChange={(e) => setSectorFilter(e.target.value)}>
          <option value="all">All Sectors</option>
          {sectors.map((sec) => (
            <option key={sec} value={sec}>
              {sec}
            </option>
          ))}
        </select>
      </div>

      {error && <div className="stk-error-box">{error}</div>}

      {/* STOCK MARKET LISTING TABLE */}
      {loading ? (
        <div className="stk-loading-state">
          <BarChart3 size={34} />
          <p>Loading daily updated stocks...</p>
        </div>
      ) : filteredStocks.length === 0 ? (
        <div className="stk-loading-state">
          <Search size={34} />
          <p>No stocks match your search or selected market/sector filter.</p>
        </div>
      ) : (
        <div className="stk-table-card">
          <div className="stk-table-wrap">
            <table className="stk-table">
              <thead>
                <tr>
                  <th>Stock & Company</th>
                  <th>Market / Sector</th>
                  <th style={{ textAlign: "right" }}>Current Price</th>
                  <th style={{ textAlign: "right" }}>Price Change</th>
                  <th style={{ textAlign: "right" }}>% Change</th>
                  <th>Feed Mode</th>
                  <th style={{ textAlign: "right" }}>Details</th>
                </tr>
              </thead>
              <tbody>
                {filteredStocks.map((stock) => {
                  const isPos = Number(stock.change) >= 0;
                  return (
                    <tr
                      key={stock.symbol}
                      className="stk-row-clickable"
                      onClick={() => setSelectedStock(stock)}
                    >
                      <td>
                        <div className="stk-name-cell">
                          <strong>{stock.displaySymbol}</strong>
                          <span>{stock.companyName}</span>
                        </div>
                      </td>
                      <td>
                        <div className="stk-meta-cell">
                          <span>{stock.market}</span>
                          <small>{stock.sector}</small>
                        </div>
                      </td>
                      <td style={{ textAlign: "right" }} className="stk-price-cell">
                        {formatStockPrice(stock.currentPrice, stock.currency)}
                      </td>
                      <td style={{ textAlign: "right" }} className={isPos ? "text-green" : "text-red"}>
                        {isPos ? "+" : ""}
                        {stock.change}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <span className={`stk-pct-pill ${isPos ? "up" : "down"}`}>
                          {isPos ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                          {isPos ? "+" : ""}
                          {stock.changePercent}%
                        </span>
                      </td>
                      <td>
                        <span className={`stk-mode-pill ${stock.dataMode === "live" ? "live" : "demo"}`}>
                          {stock.dataMode === "live" ? "Daily Market Data" : "Demo Data"}
                        </span>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <button
                          type="button"
                          className="stk-view-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedStock(stock);
                          }}
                        >
                          <Eye size={14} /> View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* C. STOCK DETAILS MODAL WITH HISTORICAL PRICE CHART */}
      {selectedStock && (
        <div className="stk-modal-backdrop" onClick={() => setSelectedStock(null)}>
          <div className="stk-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="stk-modal-head">
              <div>
                <div className="stk-modal-title-row">
                  <h3>
                    {selectedStock.companyName} ({selectedStock.displaySymbol})
                  </h3>
                  <span className={`stk-mode-pill ${selectedStock.dataMode === "live" ? "live" : "demo"}`}>
                    {selectedStock.dataMode === "live" ? "Daily Market Data" : "Demo Data"}
                  </span>
                </div>
                <p className="stk-modal-sub">
                  {selectedStock.symbol} • {selectedStock.market} • {selectedStock.sector}
                </p>
              </div>
              <button type="button" className="stk-close-btn" onClick={() => setSelectedStock(null)}>
                <X size={18} />
              </button>
            </div>

            <div className="stk-detail-price-strip">
              <div>
                <span className="stk-detail-lbl">Current Price</span>
                <h2>{formatStockPrice(selectedStock.currentPrice, selectedStock.currency)}</h2>
              </div>
              <div>
                <span className="stk-detail-lbl">Daily Change</span>
                <strong className={selectedStock.change >= 0 ? "text-green" : "text-red"}>
                  {selectedStock.change >= 0 ? "+" : ""}
                  {selectedStock.change} ({selectedStock.changePercent >= 0 ? "+" : ""}
                  {selectedStock.changePercent}%)
                </strong>
              </div>
              <div>
                <span className="stk-detail-lbl">Previous Close</span>
                <strong>{formatStockPrice(selectedStock.previousClose, selectedStock.currency)}</strong>
              </div>
              <div>
                <span className="stk-detail-lbl">Day High / Low</span>
                <strong>
                  {formatStockPrice(selectedStock.dayHigh, selectedStock.currency)} /{" "}
                  {formatStockPrice(selectedStock.dayLow, selectedStock.currency)}
                </strong>
              </div>
            </div>

            <div className="stk-detail-about">
              <h5>Company Information</h5>
              <p>{selectedStock.about}</p>
              <div className="stk-range-meta">
                <span>
                  52W Range: {formatStockPrice(selectedStock.fiftyTwoWeekLow, selectedStock.currency)} –{" "}
                  {formatStockPrice(selectedStock.fiftyTwoWeekHigh, selectedStock.currency)}
                </span>
                <span>Source: {selectedStock.source}</span>
              </div>
            </div>

            {Array.isArray(selectedStock.history) && selectedStock.history.length > 1 && (
              <div className="stk-chart-box">
                <h5>Historical Price Trend (1 Month Daily Close)</h5>
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={selectedStock.history}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" fontSize={11} />
                    <YAxis domain={["auto", "auto"]} fontSize={11} />
                    <Tooltip formatter={(val) => formatStockPrice(val, selectedStock.currency)} />
                    <Area
                      type="monotone"
                      dataKey="close"
                      stroke={selectedStock.change >= 0 ? "#16a34a" : "#dc2626"}
                      fill={selectedStock.change >= 0 ? "#16a34a" : "#dc2626"}
                      fillOpacity={0.14}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className="stk-modal-foot">
              <span className="stk-readonly-note">
                Informational market explorer only — stock buying or selling is disabled in FinTwin.
              </span>
              <button type="button" className="stk-close-primary" onClick={() => setSelectedStock(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
