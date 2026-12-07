import React, { useState, useEffect, useMemo } from "react";
import {
  Plus, Search, TrendingUp, PieChart, ArrowUpRight, ArrowDownRight,
  Trash2, Edit2, Layers, Eye, Sparkles, ExternalLink, GitCompare, X,
  Info, ShieldCheck, CheckCircle2, AlertCircle
} from "lucide-react";
import { apiRequest } from "../utils/apiConfig";
import { useLanguage } from "../context/LanguageContext";
import {
  EXPLORE_INVESTMENT_CATEGORIES,
  EXPLORE_INVESTMENT_PRODUCTS
} from "../data/investmentCatalog";
import "./InvestmentsPage.css";

const CATEGORY_CONFIG = {
  mutual_funds: { label: "Mutual Funds", color: "#2563eb" },
  stocks: { label: "Stocks", color: "#4f46e5" },
  fixed_deposits: { label: "Fixed Deposits", color: "#16a34a" },
  gold: { label: "Gold / SGB", color: "#d97706" },
  bonds: { label: "Bonds", color: "#9333ea" },
  etfs: { label: "ETFs", color: "#ea580c" },
  recurring_deposits: { label: "Recurring Deposits", color: "#0d9488" },
  ppf: { label: "PPF", color: "#0284c7" },
  nps: { label: "NPS", color: "#be185d" },
  other: { label: "Other", color: "#64748b" }
};

const ACTIVE_FILTERS = [
  { id: "all", label: "All Assets" },
  { id: "mutual_funds", label: "Mutual Funds" },
  { id: "stocks", label: "Stocks" },
  { id: "fixed_deposits", label: "Fixed Deposits" },
  { id: "gold", label: "Gold / SGB" },
  { id: "bonds", label: "Bonds" },
  { id: "etfs", label: "ETFs" },
  { id: "recurring_deposits", label: "Recurring Deposits" },
  { id: "ppf_nps", label: "PPF / NPS" },
  { id: "other", label: "Other" }
];

const EMPTY_FORM = {
  name: "",
  category: "mutual_funds",
  institution: "",
  investmentType: "SIP",
  investedAmount: "",
  currentValue: "",
  valuationType: "Manual Valuation",
  date: new Date().toISOString().split("T")[0],
  frequency: "Monthly",
  sipAmount: "",
  units: "",
  purchasePrice: "",
  currentPrice: "",
  maturityDate: "",
  risk: "Moderate",
  cagr: "",
  notes: ""
};

const formatINR = (num) => "₹" + Math.round(Number(num) || 0).toLocaleString("en-IN");

const getAuthHeaders = () => {
  const token = localStorage.getItem("token");
  if (!token) return {};
  return {
    headers: {
      "x-auth-token": token,
      Authorization: `Bearer ${token}`
    }
  };
};

export default function InvestmentsPage({ profile = {}, onInvestmentsChange }) {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState("active");
  const [investments, setInvestments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Active tab filters
  const [activeCategory, setActiveCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Add / Edit / Funds / Details modals
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingInvestment, setEditingInvestment] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");

  const [showFundsModal, setShowFundsModal] = useState(null);
  const [fundsToAdd, setFundsToAdd] = useState("");
  const [viewHolding, setViewHolding] = useState(null);

  // Explore tab filters & state
  const [exploreCategory, setExploreCategory] = useState("all");
  const [exploreSearch, setExploreSearch] = useState("");
  const [exploreMaxMin, setExploreMaxMin] = useState("all");
  const [exploreRisk, setExploreRisk] = useState("all");
  const [exploreDuration, setExploreDuration] = useState("all");
  const [exploreType, setExploreType] = useState("all");
  const [viewProduct, setViewProduct] = useState(null);
  const [compareIds, setCompareIds] = useState([]);

  // AI Advisor inline analysis
  const [aiQuery, setAiQuery] = useState("");
  const [aiAnalysis, setAiAnalysis] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");

  const syncWithDashboardAndNotifications = async (list) => {
    try {
      localStorage.setItem("fintwin_investments", JSON.stringify(list));
    } catch {
      // ignore storage quota errors
    }
    if (typeof onInvestmentsChange === "function") {
      onInvestmentsChange(list);
    }
    const token = localStorage.getItem("token");
    if (token) {
      try {
        await apiRequest("post", "/api/notifications/sync", { investments: list }, getAuthHeaders());
      } catch {
        // non-blocking notification sync
      }
    }
  };

  // Load real investments from Firestore backend (no demo seeding for empty accounts)
  useEffect(() => {
    let mounted = true;
    const loadInvestments = async () => {
      setLoading(true);
      const token = localStorage.getItem("token");
      if (!token) {
        if (mounted) {
          setInvestments([]);
          setLoading(false);
        }
        return;
      }

      try {
        const res = await apiRequest("get", "/api/investments", null, getAuthHeaders());
        const list = Array.isArray(res.data?.investments) ? res.data.investments : [];
        if (mounted) {
          setInvestments(list);
          try {
            localStorage.setItem("fintwin_investments", JSON.stringify(list));
          } catch {
            // ignore
          }
          if (typeof onInvestmentsChange === "function") {
            onInvestmentsChange(list);
          }
        }
      } catch (err) {
        console.error("Failed to fetch investments from Firestore:", err);
        if (mounted) {
          setInvestments([]);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadInvestments();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Portfolio metrics computed dynamically from real holdings
  const portfolioStats = useMemo(() => {
    let totalInvested = 0;
    let totalCurrent = 0;
    const allocationMap = {};

    investments.forEach((inv) => {
      const invAmt = Number(inv.investedAmount) || 0;
      const curAmt = Number(inv.currentValue) || 0;
      totalInvested += invAmt;
      totalCurrent += curAmt;
      const cat = CATEGORY_CONFIG[inv.category] ? inv.category : "other";
      allocationMap[cat] = (allocationMap[cat] || 0) + curAmt;
    });

    const totalReturn = totalCurrent - totalInvested;
    const returnPct = totalInvested > 0 ? ((totalReturn / totalInvested) * 100).toFixed(2) : "0.00";

    const allocationList = Object.entries(allocationMap)
      .map(([cat, value]) => ({
        category: cat,
        label: CATEGORY_CONFIG[cat]?.label || "Other",
        color: CATEGORY_CONFIG[cat]?.color || "#64748b",
        value,
        percentage: totalCurrent > 0 ? ((value / totalCurrent) * 100).toFixed(1) : "0.0"
      }))
      .sort((a, b) => b.value - a.value);

    const topCategory = allocationList.length > 0 ? allocationList[0] : null;
    return { totalInvested, totalCurrent, totalReturn, returnPct, allocationList, topCategory };
  }, [investments]);

  // Filtered user holdings
  const filteredInvestments = useMemo(() => {
    return investments.filter((inv) => {
      const matchesCategory =
        activeCategory === "all" ||
        (activeCategory === "ppf_nps"
          ? inv.category === "ppf" || inv.category === "nps"
          : inv.category === activeCategory);
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        (inv.name || "").toLowerCase().includes(q) ||
        (inv.institution || "").toLowerCase().includes(q) ||
        (CATEGORY_CONFIG[inv.category]?.label || "").toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [investments, activeCategory, searchQuery]);

  // Filtered catalog products
  const filteredExploreProducts = useMemo(() => {
    return EXPLORE_INVESTMENT_PRODUCTS.filter((p) => {
      if (exploreCategory !== "all" && p.category !== exploreCategory) return false;
      if (exploreMaxMin !== "all" && Number(p.minInvestment) > Number(exploreMaxMin)) return false;
      if (exploreRisk !== "all" && p.riskLevel !== exploreRisk) return false;
      if (exploreType !== "all" && !p.investmentType.toLowerCase().includes(exploreType.toLowerCase())) {
        return false;
      }
      if (exploreDuration === "open" && !/open|instant|no lock/i.test(`${p.duration} ${p.lockIn}`)) {
        return false;
      }
      if (exploreDuration === "long" && /open-ended \(no lock/i.test(`${p.duration} ${p.lockIn}`)) {
        return false;
      }
      if (exploreDuration === "tax" && !/80c|tax|exempt|eee/i.test(`${p.taxBenefits} ${p.name}`)) {
        return false;
      }
      const q = exploreSearch.trim().toLowerCase();
      if (q) {
        const hay = `${p.name} ${p.provider} ${p.description} ${p.taxBenefits}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [exploreCategory, exploreMaxMin, exploreRisk, exploreType, exploreDuration, exploreSearch]);

  const compareProducts = useMemo(() => {
    return EXPLORE_INVESTMENT_PRODUCTS.filter((p) => compareIds.includes(p.id));
  }, [compareIds]);

  const openAddModal = () => {
    setEditingInvestment(null);
    setFormData(EMPTY_FORM);
    setFormError("");
    setShowFormModal(true);
  };

  const openEditModal = (inv) => {
    setEditingInvestment(inv);
    setFormData({
      name: inv.name || "",
      category: inv.category || "mutual_funds",
      institution: inv.institution || "",
      investmentType: inv.investmentType || "Lumpsum",
      investedAmount: inv.investedAmount ?? "",
      currentValue: inv.currentValue ?? "",
      valuationType: inv.valuationType || "Manual Valuation",
      date: inv.date || new Date().toISOString().split("T")[0],
      frequency: inv.frequency || "One-time",
      sipAmount: inv.sipAmount ?? "",
      units: inv.units ?? "",
      purchasePrice: inv.purchasePrice ?? "",
      currentPrice: inv.currentPrice ?? "",
      maturityDate: inv.maturityDate || "",
      risk: inv.risk || "Moderate",
      cagr: inv.cagr ?? "",
      notes: inv.notes || ""
    });
    setFormError("");
    setShowFormModal(true);
  };

  const handleSaveInvestment = async (e) => {
    e.preventDefault();
    setFormError("");
    const invested = Number(formData.investedAmount);
    const current = formData.currentValue === "" ? invested : Number(formData.currentValue);
    if (!formData.name.trim()) {
      setFormError("Please enter an investment name.");
      return;
    }
    if (!Number.isFinite(invested) || invested <= 0) {
      setFormError("Please enter a valid positive invested amount.");
      return;
    }

    const payload = {
      ...formData,
      name: formData.name.trim(),
      institution: formData.institution.trim() || "Direct / Self",
      investedAmount: invested,
      currentValue: Number.isFinite(current) && current >= 0 ? current : invested,
      sipAmount: formData.sipAmount !== "" ? Number(formData.sipAmount) : 0,
      units: formData.units !== "" ? Number(formData.units) : null,
      purchasePrice: formData.purchasePrice !== "" ? Number(formData.purchasePrice) : null,
      currentPrice: formData.currentPrice !== "" ? Number(formData.currentPrice) : null,
      cagr: formData.cagr !== "" ? Number(formData.cagr) : null
    };

    setSaving(true);
    try {
      let updatedList = investments;
      if (editingInvestment) {
        const res = await apiRequest("put", `/api/investments/${editingInvestment.id}`, payload, getAuthHeaders());
        const saved = res.data?.investment;
        updatedList = investments.map((item) => (item.id === editingInvestment.id ? saved : item));
      } else {
        const res = await apiRequest("post", "/api/investments", payload, getAuthHeaders());
        const saved = res.data?.investment;
        updatedList = [saved, ...investments];
      }
      setInvestments(updatedList);
      await syncWithDashboardAndNotifications(updatedList);
      setShowFormModal(false);
      setEditingInvestment(null);
    } catch (err) {
      console.error("Save investment error:", err);
      setFormError(err.response?.data?.msg || "Failed to save investment. Please ensure you are signed in.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteInvestment = async (id) => {
    if (!window.confirm("Remove this investment from your portfolio?")) return;
    try {
      await apiRequest("delete", `/api/investments/${id}`, null, getAuthHeaders());
      const updatedList = investments.filter((inv) => inv.id !== id);
      setInvestments(updatedList);
      if (viewHolding?.id === id) setViewHolding(null);
      await syncWithDashboardAndNotifications(updatedList);
    } catch (err) {
      console.error("Delete investment error:", err);
      alert(err.response?.data?.msg || "Could not delete investment.");
    }
  };

  const handleAddFundsSubmit = async (e) => {
    e.preventDefault();
    const added = Number(fundsToAdd);
    if (!added || added <= 0 || !showFundsModal) return;

    setSaving(true);
    try {
      const res = await apiRequest(
        "put",
        `/api/investments/${showFundsModal.id}`,
        { addContributionAmount: added },
        getAuthHeaders()
      );
      const updatedItem = res.data?.investment;
      const updatedList = investments.map((inv) => (inv.id === showFundsModal.id ? updatedItem : inv));
      setInvestments(updatedList);
      await syncWithDashboardAndNotifications(updatedList);
      setShowFundsModal(null);
      setFundsToAdd("");
    } catch (err) {
      console.error("Add funds error:", err);
      alert(err.response?.data?.msg || "Failed to record contribution.");
    } finally {
      setSaving(false);
    }
  };

  const toggleCompare = (productId) => {
    setCompareIds((prev) => {
      if (prev.includes(productId)) return prev.filter((id) => id !== productId);
      if (prev.length >= 4) {
        alert("You can compare up to 4 investment options at once.");
        return prev;
      }
      return [...prev, productId];
    });
  };

  const handleAnalyzeWithAI = async (customPrompt) => {
    setAiLoading(true);
    setAiError("");
    setAiAnalysis("");

    const activeSummary =
      investments.length > 0
        ? investments
            .map(
              (i) =>
                `${i.name} (${CATEGORY_CONFIG[i.category]?.label || i.category}): Invested ₹${i.investedAmount}, Current ₹${i.currentValue}, Risk: ${i.risk}`
            )
            .join("; ")
        : "No active holdings recorded yet.";

    const comparedSummary =
      compareProducts.length > 0
        ? compareProducts
            .map(
              (p) =>
                `${p.name} (${p.provider}, ${p.category}, Min ₹${p.minInvestment}, Indicative Return: ${p.indicativeReturn}, Risk: ${p.riskLevel}, Lock-in: ${p.lockIn})`
            )
            .join(" | ")
        : "None specifically selected for comparison.";

    const promptText =
      customPrompt ||
      aiQuery.trim() ||
      (compareProducts.length > 0
        ? `Compare and analyze these investment options for my Indian financial profile: ${comparedSummary}. Consider liquidity, risk, taxation, lock-in, and suitability alongside my current portfolio: ${activeSummary}. Note clearly that market-linked returns are not guaranteed.`
        : `Review my current Indian investment portfolio diversification and suggest improvements based on risk tolerance, liquidity, and tax efficiency. Portfolio: ${activeSummary}.`);

    try {
      const res = await apiRequest(
        "post",
        "/api/chat",
        {
          message: promptText,
          userId: profile?.email || localStorage.getItem("userEmail") || "guest",
          userProfile: {
            ...profile,
            activeInvestmentsCount: investments.length,
            totalInvested: portfolioStats.totalInvested,
            totalCurrentValue: portfolioStats.totalCurrent
          }
        },
        getAuthHeaders()
      );
      setAiAnalysis(res.data?.reply || "No analysis returned.");
    } catch (err) {
      console.error("AI investment analysis error:", err);
      setAiError("Unable to reach FinTwin AI Advisor right now. Please try again.");
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="investments-page-container">
      {/* HEADER */}
      <div className="inv-header">
        <div>
          <h2>{t("inv_title", "Investment Management & Explorer")}</h2>
          <p>
            {t(
              "inv_subtitle",
              "Track equity, mutual funds, fixed deposits, gold and bonds in one place. Monitor portfolio performance and explore investment opportunities."
            )}
          </p>
        </div>
        <button type="button" className="add-inv-btn" onClick={openAddModal}>
          <Plus size={18} />
          <span>{t("inv_add_btn", "Add Investment")}</span>
        </button>
      </div>

      {/* 4 PORTFOLIO SUMMARY CARDS */}
      <div className="inv-summary-grid">
        <div className="inv-summary-card">
          <div className="inv-card-top">
            <span className="inv-card-label">{t("inv_total_invested", "Total Invested")}</span>
            <Layers size={18} className="inv-icon-muted" />
          </div>
          <h3 className="inv-card-val">{formatINR(portfolioStats.totalInvested)}</h3>
          <span className="inv-card-sub">
            {investments.length} {investments.length === 1 ? "Registered Holding" : "Registered Holdings"}
          </span>
        </div>

        <div className="inv-summary-card highlight">
          <div className="inv-card-top">
            <span className="inv-card-label">{t("inv_current_value", "Current Portfolio Value")}</span>
            <TrendingUp size={18} className="inv-icon-primary" />
          </div>
          <h3 className="inv-card-val">{formatINR(portfolioStats.totalCurrent)}</h3>
          <span className="inv-card-sub">Manually tracked / last-updated valuations</span>
        </div>

        <div className="inv-summary-card">
          <div className="inv-card-top">
            <span className="inv-card-label">{t("inv_total_returns", "Total Returns")}</span>
            {portfolioStats.totalReturn >= 0 ? (
              <ArrowUpRight size={18} className="inv-icon-green" />
            ) : (
              <ArrowDownRight size={18} className="inv-icon-red" />
            )}
          </div>
          <h3 className={`inv-card-val ${portfolioStats.totalReturn >= 0 ? "text-green" : "text-red"}`}>
            {portfolioStats.totalReturn >= 0 ? "+" : "-"}
            {formatINR(Math.abs(portfolioStats.totalReturn))}
          </h3>
          <span className={`inv-card-sub ${portfolioStats.totalReturn >= 0 ? "text-green" : "text-red"}`}>
            {portfolioStats.totalReturn >= 0 ? "+" : ""}
            {portfolioStats.returnPct}% Overall Return
          </span>
        </div>

        <div className="inv-summary-card">
          <div className="inv-card-top">
            <span className="inv-card-label">{t("inv_leading_asset", "Leading Asset Class")}</span>
            <PieChart size={18} className="inv-icon-muted" />
          </div>
          <h3 className="inv-card-val">
            {portfolioStats.topCategory ? portfolioStats.topCategory.label : "—"}
          </h3>
          <span className="inv-card-sub">
            {portfolioStats.topCategory
              ? `${portfolioStats.topCategory.percentage}% of portfolio`
              : "No active holdings yet"}
          </span>
        </div>
      </div>

      {/* ASSET CLASS DIVERSIFICATION BAR */}
      {investments.length > 0 && (
        <div className="inv-allocation-panel">
          <div className="inv-alloc-header">
            <h4>{t("inv_diversification", "Asset Class Diversification")}</h4>
            <span>Based on Current Portfolio Valuation</span>
          </div>
          <div className="inv-alloc-bar">
            {portfolioStats.allocationList.map((item) => (
              <div
                key={item.category}
                className="inv-alloc-segment"
                style={{ width: `${item.percentage}%`, backgroundColor: item.color }}
                title={`${item.label}: ${formatINR(item.value)} (${item.percentage}%)`}
              />
            ))}
          </div>
          <div className="inv-alloc-legend">
            {portfolioStats.allocationList.map((item) => (
              <div key={item.category} className="inv-legend-item">
                <span className="inv-legend-dot" style={{ backgroundColor: item.color }} />
                <span className="inv-legend-name">{item.label}</span>
                <span className="inv-legend-pct">
                  {item.percentage}% ({formatINR(item.value)})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBNAV TABS (STRICT SEPARATION: ACTIVE HOLDINGS vs EXPLORE CATALOG) */}
      <div className="inv-subnav-tabs">
        <button
          type="button"
          className={`inv-subnav-btn ${activeTab === "active" ? "active" : ""}`}
          onClick={() => setActiveTab("active")}
        >
          {t("inv_tab_active", "My Active Investments")} ({investments.length})
        </button>
        <button
          type="button"
          className={`inv-subnav-btn ${activeTab === "explore" ? "active" : ""}`}
          onClick={() => setActiveTab("explore")}
        >
          {t("inv_tab_explore", "Explore & Compare Investment Options")} ({EXPLORE_INVESTMENT_PRODUCTS.length})
        </button>
      </div>

      {/* TAB 1: MY ACTIVE INVESTMENTS */}
      {activeTab === "active" && (
        <div className="inv-active-section">
          <div className="inv-toolbar">
            <div className="inv-category-pills">
              {ACTIVE_FILTERS.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`inv-pill ${activeCategory === cat.id ? "active" : ""}`}
                  onClick={() => setActiveCategory(cat.id)}
                >
                  {cat.label}
                </button>
              ))}
            </div>
            <div className="inv-search-box">
              <Search size={16} />
              <input
                type="text"
                placeholder="Search by holding, AMC, or bank..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          {loading ? (
            <div className="inv-empty-state">
              <TrendingUp size={36} />
              <h4>Loading your investments...</h4>
              <p>Fetching your portfolio from FinTwin cloud storage.</p>
            </div>
          ) : filteredInvestments.length === 0 ? (
            <div className="inv-empty-state">
              <TrendingUp size={40} />
              <h4>
                {investments.length === 0
                  ? "No Active Investments Registered Yet"
                  : "No Holdings Match Your Filter"}
              </h4>
              <p>
                {investments.length === 0
                  ? "Start tracking your actual mutual funds, stocks, FDs, gold, bonds, PPF, or NPS holdings — or browse products in Explore & Compare."
                  : "Try switching category tabs or clearing the search box."}
              </p>
              <div className="inv-empty-actions">
                <button type="button" className="add-inv-btn" onClick={openAddModal}>
                  <Plus size={16} /> Add Investment
                </button>
                {investments.length === 0 && (
                  <button
                    type="button"
                    className="inv-secondary-btn"
                    onClick={() => setActiveTab("explore")}
                  >
                    Explore Investment Options
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="inv-cards-grid">
              {filteredInvestments.map((inv) => {
                const invested = Number(inv.investedAmount) || 0;
                const current = Number(inv.currentValue) || 0;
                const gain = current - invested;
                const gainPct = invested > 0 ? ((gain / invested) * 100).toFixed(2) : "0.00";
                const isGain = gain >= 0;
                const catInfo = CATEGORY_CONFIG[inv.category] || CATEGORY_CONFIG.other;

                return (
                  <div key={inv.id} className="inv-item-card">
                    <div className="inv-item-header">
                      <span className={`inv-tag ${inv.category || "other"}`}>{catInfo.label}</span>
                      <div className="inv-card-badges">
                        {inv.risk && <span className="inv-risk-badge">{inv.risk} Risk</span>}
                      </div>
                    </div>

                    <h4 className="inv-item-title">{inv.name}</h4>
                    <p className="inv-item-inst">
                      {inv.institution || "Direct"} • {inv.investmentType || "Lumpsum"} ({inv.frequency || "One-time"})
                    </p>

                    <div className="inv-metrics-row">
                      <div className="inv-metric">
                        <span>Invested</span>
                        <strong>{formatINR(invested)}</strong>
                      </div>
                      <div className="inv-metric">
                        <span>Current Value</span>
                        <strong>{formatINR(current)}</strong>
                      </div>
                      <div className="inv-metric">
                        <span>Gain / Loss</span>
                        <strong className={isGain ? "text-green" : "text-red"}>
                          {isGain ? "+" : "-"}
                          {formatINR(Math.abs(gain))} ({isGain ? "+" : ""}
                          {gainPct}%)
                        </strong>
                      </div>
                    </div>

                    <div className="inv-meta-strip">
                      {inv.sipAmount ? <span>SIP: {formatINR(inv.sipAmount)}/mo</span> : null}
                      {inv.units ? <span>Units: {inv.units}</span> : null}
                      {inv.cagr ? <span>Est. CAGR: {inv.cagr}%</span> : null}
                      {inv.maturityDate ? (
                        <span>Maturity: {new Date(inv.maturityDate).toLocaleDateString("en-IN")}</span>
                      ) : null}
                    </div>

                    <div className="inv-valuation-note">
                      <Info size={12} />
                      <span>
                        {inv.valuationType || "Manual Valuation"} • Updated{" "}
                        {inv.lastUpdatedAt
                          ? new Date(inv.lastUpdatedAt).toLocaleDateString("en-IN")
                          : inv.date || "Recently"}
                      </span>
                    </div>

                    <div className="inv-card-footer">
                      <button
                        type="button"
                        className="inv-action-btn"
                        onClick={() => setViewHolding(inv)}
                      >
                        <Eye size={14} /> Details
                      </button>
                      <button
                        type="button"
                        className="inv-action-btn"
                        onClick={() => openEditModal(inv)}
                      >
                        <Edit2 size={14} /> Edit
                      </button>
                      <button
                        type="button"
                        className="inv-action-btn primary"
                        onClick={() => {
                          setShowFundsModal(inv);
                          setFundsToAdd("");
                        }}
                      >
                        <Plus size={14} /> Add Funds
                      </button>
                      <button
                        type="button"
                        className="inv-icon-del"
                        onClick={() => handleDeleteInvestment(inv.id)}
                        title="Delete Holding"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: EXPLORE & COMPARE INVESTMENT OPTIONS */}
      {activeTab === "explore" && (
        <div className="inv-explore-section">
          <div className="inv-disclaimer-banner">
            <ShieldCheck size={18} />
            <span>
              Product figures below are indicative reference ranges only — market-linked returns are not guaranteed and fixed/small-savings rates revise periodically. Always confirm latest rates and Scheme Information Documents on the linked official portals.
            </span>
          </div>

          <div className="inv-explore-categories">
            {EXPLORE_INVESTMENT_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`inv-pill ${exploreCategory === cat.id ? "active" : ""}`}
                onClick={() => setExploreCategory(cat.id)}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="inv-explore-filters">
            <div className="inv-search-box">
              <Search size={16} />
              <input
                type="text"
                placeholder="Search fund, issuer, SGB, PPF, NPS..."
                value={exploreSearch}
                onChange={(e) => setExploreSearch(e.target.value)}
              />
            </div>

            <select value={exploreMaxMin} onChange={(e) => setExploreMaxMin(e.target.value)}>
              <option value="all">Any Min Investment</option>
              <option value="500">Min ≤ ₹500</option>
              <option value="1000">Min ≤ ₹1,000</option>
              <option value="5000">Min ≤ ₹5,000</option>
              <option value="10000">Min ≤ ₹10,000</option>
            </select>

            <select value={exploreRisk} onChange={(e) => setExploreRisk(e.target.value)}>
              <option value="all">All Risk Levels</option>
              <option value="Low">Low Risk</option>
              <option value="Moderate">Moderate Risk</option>
              <option value="Moderate-High">Moderate-High Risk</option>
              <option value="High">High Risk</option>
              <option value="Very High">Very High Risk</option>
            </select>

            <select value={exploreDuration} onChange={(e) => setExploreDuration(e.target.value)}>
              <option value="all">All Lock-in / Durations</option>
              <option value="open">Open-ended / High Liquidity</option>
              <option value="long">Fixed / Long-Term Lock-in</option>
              <option value="tax">Tax-Saving (80C / EEE)</option>
            </select>

            <select value={exploreType} onChange={(e) => setExploreType(e.target.value)}>
              <option value="all">All Investment Types</option>
              <option value="SIP">SIP Eligible</option>
              <option value="Lumpsum">Lumpsum</option>
              <option value="Term Deposit">Term Deposit / FD</option>
              <option value="Recurring">Recurring Deposit</option>
              <option value="Government">Government-Backed</option>
            </select>
          </div>

          {/* SIDE-BY-SIDE COMPARISON PANEL */}
          {compareProducts.length > 0 && (
            <div className="inv-compare-panel">
              <div className="inv-compare-header">
                <div>
                  <h4>
                    <GitCompare size={18} /> Side-by-Side Comparison ({compareProducts.length}/4)
                  </h4>
                  <p>Compare liquidity, risk profile, lock-in, indicative returns, and tax rules.</p>
                </div>
                <div className="inv-compare-actions">
                  <button
                    type="button"
                    className="inv-ai-btn"
                    onClick={() => handleAnalyzeWithAI()}
                    disabled={aiLoading}
                  >
                    <Sparkles size={15} /> {aiLoading ? "Analyzing..." : "Analyze with AI Advisor"}
                  </button>
                  <button
                    type="button"
                    className="inv-secondary-btn"
                    onClick={() => setCompareIds([])}
                  >
                    Clear All
                  </button>
                </div>
              </div>

              <div className="inv-compare-table-wrap">
                <table className="inv-compare-table">
                  <thead>
                    <tr>
                      <th>Attribute</th>
                      {compareProducts.map((p) => (
                        <th key={p.id}>
                          <div className="inv-comp-col-head">
                            <span>{p.name}</span>
                            <button type="button" onClick={() => toggleCompare(p.id)} title="Remove">
                              <X size={14} />
                            </button>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Provider / Issuer</td>
                      {compareProducts.map((p) => (
                        <td key={p.id}>{p.provider}</td>
                      ))}
                    </tr>
                    <tr>
                      <td>Category & Type</td>
                      {compareProducts.map((p) => (
                        <td key={p.id}>
                          {CATEGORY_CONFIG[p.category]?.label || p.category} ({p.investmentType})
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td>Min Investment</td>
                      {compareProducts.map((p) => (
                        <td key={p.id}>{formatINR(p.minInvestment)}</td>
                      ))}
                    </tr>
                    <tr>
                      <td>Indicative Return / Rate</td>
                      {compareProducts.map((p) => (
                        <td key={p.id}>
                          <strong>{p.indicativeReturn}</strong>
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td>Risk Level</td>
                      {compareProducts.map((p) => (
                        <td key={p.id}>{p.riskLevel}</td>
                      ))}
                    </tr>
                    <tr>
                      <td>Duration / Lock-in</td>
                      {compareProducts.map((p) => (
                        <td key={p.id}>
                          {p.duration} • {p.lockIn}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td>Liquidity</td>
                      {compareProducts.map((p) => (
                        <td key={p.id}>{p.liquidity}</td>
                      ))}
                    </tr>
                    <tr>
                      <td>Tax Rules</td>
                      {compareProducts.map((p) => (
                        <td key={p.id}>{p.taxBenefits}</td>
                      ))}
                    </tr>
                    <tr>
                      <td>Official Portal</td>
                      {compareProducts.map((p) => (
                        <td key={p.id}>
                          <a
                            href={p.officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inv-official-link"
                          >
                            Visit Official Site <ExternalLink size={13} />
                          </a>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* CATALOG CARDS GRID */}
          <div className="inv-catalog-grid">
            {filteredExploreProducts.map((product) => {
              const isSelected = compareIds.includes(product.id);
              return (
                <div key={product.id} className="inv-catalog-card">
                  <div className="inv-item-header">
                    <span className={`inv-tag ${product.category}`}>
                      {CATEGORY_CONFIG[product.category]?.label || product.category}
                    </span>
                    <span className="inv-risk-badge">{product.riskLevel} Risk</span>
                  </div>

                  <h4 className="inv-item-title">{product.name}</h4>
                  <p className="inv-item-inst">
                    {product.provider} • {product.investmentType}
                  </p>
                  <p className="inv-cat-desc">{product.description}</p>

                  <div className="inv-cat-stats">
                    <div>
                      <span>Min Amount</span>
                      <strong>{formatINR(product.minInvestment)}</strong>
                    </div>
                    <div>
                      <span>Indicative Return</span>
                      <strong>{product.indicativeReturn}</strong>
                    </div>
                    <div>
                      <span>Lock-in</span>
                      <strong>{product.lockIn}</strong>
                    </div>
                  </div>

                  <div className="inv-cat-tax">
                    <CheckCircle2 size={14} />
                    <span>{product.taxBenefits}</span>
                  </div>

                  <div className="inv-card-footer">
                    <button
                      type="button"
                      className="inv-action-btn"
                      onClick={() => setViewProduct(product)}
                    >
                      <Eye size={14} /> View Details
                    </button>
                    <button
                      type="button"
                      className={`inv-action-btn ${isSelected ? "primary" : ""}`}
                      onClick={() => toggleCompare(product.id)}
                    >
                      <GitCompare size={14} /> {isSelected ? "In Compare" : "Compare"}
                    </button>
                    <a
                      href={product.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inv-portal-btn"
                    >
                      Official Site <ExternalLink size={13} />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ANALYZE WITH AI ADVISOR PANEL */}
          <div className="inv-ai-panel">
            <div className="inv-ai-header">
              <div>
                <h4>
                  <Sparkles size={18} /> Analyze Portfolio & Options with FinTwin AI Advisor
                </h4>
                <p>
                  Ask FinTwin AI to compare selected options, evaluate tax impact (80C/LTCG/STCG), or review how an asset fits your active portfolio and risk profile.
                </p>
              </div>
            </div>
            <div className="inv-ai-input-row">
              <input
                type="text"
                placeholder="e.g., Should I split ₹10,000/month between Nifty 50 Index Fund and PPF for a 7-year goal?"
                value={aiQuery}
                onChange={(e) => setAiQuery(e.target.value)}
              />
              <button
                type="button"
                className="inv-ai-btn"
                onClick={() => handleAnalyzeWithAI(aiQuery)}
                disabled={aiLoading}
              >
                <Sparkles size={15} /> {aiLoading ? "Analyzing..." : "Ask AI Advisor"}
              </button>
            </div>
            {aiError && (
              <div className="inv-ai-error">
                <AlertCircle size={15} /> {aiError}
              </div>
            )}
            {aiAnalysis && (
              <div className="inv-ai-response">
                <pre>{aiAnalysis}</pre>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ADD / EDIT INVESTMENT MODAL (15 FIELDS) */}
      {showFormModal && (
        <div className="inv-modal-backdrop" onClick={() => setShowFormModal(false)}>
          <div className="inv-modal-box inv-modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="inv-modal-head">
              <h3>{editingInvestment ? "Edit Registered Investment" : "Add New Investment"}</h3>
              <button type="button" onClick={() => setShowFormModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveInvestment}>
              {formError && <div className="inv-form-error">{formError}</div>}
              <div className="inv-form-grid">
                <div className="inv-form-group">
                  <label>Investment Name *</label>
                  <input
                    type="text"
                    placeholder="e.g., HDFC Nifty 50 Index Fund Direct"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>

                <div className="inv-form-group">
                  <label>Asset Category *</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  >
                    <option value="mutual_funds">Mutual Funds</option>
                    <option value="stocks">Stocks</option>
                    <option value="fixed_deposits">Fixed Deposits</option>
                    <option value="gold">Gold / SGB</option>
                    <option value="bonds">Bonds</option>
                    <option value="etfs">ETFs</option>
                    <option value="recurring_deposits">Recurring Deposits</option>
                    <option value="ppf">PPF</option>
                    <option value="nps">NPS</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div className="inv-form-group">
                  <label>Platform / AMC / Bank *</label>
                  <input
                    type="text"
                    placeholder="e.g., Groww / Zerodha / SBI / HDFC AMC"
                    value={formData.institution}
                    onChange={(e) => setFormData({ ...formData, institution: e.target.value })}
                  />
                </div>

                <div className="inv-form-group">
                  <label>Investment Type</label>
                  <select
                    value={formData.investmentType}
                    onChange={(e) => setFormData({ ...formData, investmentType: e.target.value })}
                  >
                    <option value="SIP">SIP</option>
                    <option value="Lumpsum">Lumpsum</option>
                    <option value="Recurring">Recurring Deposit</option>
                    <option value="Fixed Term">Fixed Term</option>
                  </select>
                </div>

                <div className="inv-form-group">
                  <label>Invested Amount (₹) *</label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    placeholder="50000"
                    value={formData.investedAmount}
                    onChange={(e) => setFormData({ ...formData, investedAmount: e.target.value })}
                    required
                  />
                </div>

                <div className="inv-form-group">
                  <label>Current Valuation (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="56000 (defaults to Invested if blank)"
                    value={formData.currentValue}
                    onChange={(e) => setFormData({ ...formData, currentValue: e.target.value })}
                  />
                </div>

                <div className="inv-form-group">
                  <label>Valuation Source</label>
                  <select
                    value={formData.valuationType}
                    onChange={(e) => setFormData({ ...formData, valuationType: e.target.value })}
                  >
                    <option value="Manual Valuation">Manual Valuation</option>
                    <option value="Estimated Value">Estimated Value</option>
                  </select>
                </div>

                <div className="inv-form-group">
                  <label>Investment Start Date</label>
                  <input
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  />
                </div>

                <div className="inv-form-group">
                  <label>SIP / Contribution Frequency</label>
                  <select
                    value={formData.frequency}
                    onChange={(e) => setFormData({ ...formData, frequency: e.target.value })}
                  >
                    <option value="One-time">One-time</option>
                    <option value="Monthly">Monthly</option>
                    <option value="Quarterly">Quarterly</option>
                    <option value="Yearly">Yearly</option>
                  </select>
                </div>

                <div className="inv-form-group">
                  <label>SIP / Recurring Amount (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="Optional monthly/periodic SIP"
                    value={formData.sipAmount}
                    onChange={(e) => setFormData({ ...formData, sipAmount: e.target.value })}
                  />
                </div>

                <div className="inv-form-group">
                  <label>Units / Quantity</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="Optional (e.g., 125.4 units)"
                    value={formData.units}
                    onChange={(e) => setFormData({ ...formData, units: e.target.value })}
                  />
                </div>

                <div className="inv-form-group">
                  <label>Purchase Price / Avg NAV (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="Optional"
                    value={formData.purchasePrice}
                    onChange={(e) => setFormData({ ...formData, purchasePrice: e.target.value })}
                  />
                </div>

                <div className="inv-form-group">
                  <label>Current Price / NAV (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="Optional"
                    value={formData.currentPrice}
                    onChange={(e) => setFormData({ ...formData, currentPrice: e.target.value })}
                  />
                </div>

                <div className="inv-form-group">
                  <label>Maturity / Lock-in Date</label>
                  <input
                    type="date"
                    value={formData.maturityDate}
                    onChange={(e) => setFormData({ ...formData, maturityDate: e.target.value })}
                  />
                </div>

                <div className="inv-form-group">
                  <label>Risk Level</label>
                  <select
                    value={formData.risk}
                    onChange={(e) => setFormData({ ...formData, risk: e.target.value })}
                  >
                    <option value="Low">Low</option>
                    <option value="Moderate">Moderate</option>
                    <option value="High">High</option>
                    <option value="Very High">Very High</option>
                  </select>
                </div>

                <div className="inv-form-group">
                  <label>Expected / Historical CAGR (%)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="e.g., 12.5"
                    value={formData.cagr}
                    onChange={(e) => setFormData({ ...formData, cagr: e.target.value })}
                  />
                </div>
              </div>

              <div className="inv-form-group" style={{ marginTop: "10px" }}>
                <label>Notes</label>
                <textarea
                  rows="2"
                  placeholder="Folio number, bank branch, tax-saving tag, or goal link..."
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                />
              </div>

              <div className="inv-modal-actions">
                <button
                  type="button"
                  className="inv-btn-cancel"
                  onClick={() => setShowFormModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="inv-btn-save" disabled={saving}>
                  {saving ? "Saving..." : editingInvestment ? "Update Holding" : "Save Investment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD FUNDS MODAL */}
      {showFundsModal && (
        <div className="inv-modal-backdrop" onClick={() => setShowFundsModal(null)}>
          <div className="inv-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="inv-modal-head">
              <h3>Add Contribution</h3>
              <button type="button" onClick={() => setShowFundsModal(null)}>
                <X size={18} />
              </button>
            </div>
            <p className="inv-modal-subtitle">
              Record a new SIP installment or top-up for <strong>{showFundsModal.name}</strong>
            </p>
            <form onSubmit={handleAddFundsSubmit}>
              <div className="inv-form-group">
                <label>Additional Amount (₹)</label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  placeholder="5000"
                  value={fundsToAdd}
                  onChange={(e) => setFundsToAdd(e.target.value)}
                  required
                  autoFocus
                />
              </div>
              <div className="inv-modal-actions">
                <button
                  type="button"
                  className="inv-btn-cancel"
                  onClick={() => setShowFundsModal(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="inv-btn-save" disabled={saving}>
                  {saving ? "Updating..." : "Add Contribution"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* HOLDING VIEW DETAILS MODAL */}
      {viewHolding && (
        <div className="inv-modal-backdrop" onClick={() => setViewHolding(null)}>
          <div className="inv-modal-box inv-modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="inv-modal-head">
              <h3>{viewHolding.name}</h3>
              <button type="button" onClick={() => setViewHolding(null)}>
                <X size={18} />
              </button>
            </div>
            <p className="inv-modal-subtitle">
              {CATEGORY_CONFIG[viewHolding.category]?.label || viewHolding.category} • {viewHolding.institution}
            </p>
            <div className="inv-detail-grid">
              <div><span>Investment Type</span><strong>{viewHolding.investmentType || "Lumpsum"}</strong></div>
              <div><span>Frequency</span><strong>{viewHolding.frequency || "One-time"}</strong></div>
              <div><span>Invested Capital</span><strong>{formatINR(viewHolding.investedAmount)}</strong></div>
              <div><span>Current Valuation</span><strong>{formatINR(viewHolding.currentValue)}</strong></div>
              <div><span>Valuation Type</span><strong>{viewHolding.valuationType || "Manual Valuation"}</strong></div>
              <div><span>Risk Level</span><strong>{viewHolding.risk || "Moderate"}</strong></div>
              <div><span>Units / Quantity</span><strong>{viewHolding.units || "—"}</strong></div>
              <div><span>Avg Buy / Current Price</span><strong>{viewHolding.purchasePrice ? `₹${viewHolding.purchasePrice}` : "—"} / {viewHolding.currentPrice ? `₹${viewHolding.currentPrice}` : "—"}</strong></div>
              <div><span>Start Date</span><strong>{viewHolding.date || "—"}</strong></div>
              <div><span>Maturity / Lock-in</span><strong>{viewHolding.maturityDate || "Open-ended"}</strong></div>
            </div>
            {viewHolding.notes && (
              <div className="inv-detail-notes">
                <strong>Notes:</strong> {viewHolding.notes}
              </div>
            )}
            {Array.isArray(viewHolding.contributions) && viewHolding.contributions.length > 0 && (
              <div className="inv-contrib-log">
                <h5>Contribution History</h5>
                <ul>
                  {viewHolding.contributions.slice(0, 6).map((c, idx) => (
                    <li key={idx}>
                      <span>{new Date(c.date).toLocaleDateString("en-IN")}</span>
                      <strong>+{formatINR(c.amount)}</strong>
                      <small>{c.note || "Contribution"}</small>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="inv-modal-actions">
              <button type="button" className="inv-btn-cancel" onClick={() => setViewHolding(null)}>
                Close
              </button>
              <button
                type="button"
                className="inv-btn-save"
                onClick={() => {
                  const target = viewHolding;
                  setViewHolding(null);
                  openEditModal(target);
                }}
              >
                Edit Holding
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EXPLORE PRODUCT VIEW DETAILS MODAL */}
      {viewProduct && (
        <div className="inv-modal-backdrop" onClick={() => setViewProduct(null)}>
          <div className="inv-modal-box inv-modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="inv-modal-head">
              <h3>{viewProduct.name}</h3>
              <button type="button" onClick={() => setViewProduct(null)}>
                <X size={18} />
              </button>
            </div>
            <p className="inv-modal-subtitle">
              {viewProduct.provider} • {CATEGORY_CONFIG[viewProduct.category]?.label || viewProduct.category}
            </p>
            <p className="inv-cat-desc" style={{ marginBottom: "14px" }}>{viewProduct.description}</p>
            <div className="inv-detail-grid">
              <div><span>Min Investment</span><strong>{formatINR(viewProduct.minInvestment)}</strong></div>
              <div><span>Indicative Return / Rate</span><strong>{viewProduct.indicativeReturn}</strong></div>
              <div><span>Risk Level</span><strong>{viewProduct.riskLevel}</strong></div>
              <div><span>Investment Type</span><strong>{viewProduct.investmentType}</strong></div>
              <div><span>Duration</span><strong>{viewProduct.duration}</strong></div>
              <div><span>Lock-in Period</span><strong>{viewProduct.lockIn}</strong></div>
              <div><span>Liquidity</span><strong>{viewProduct.liquidity}</strong></div>
              <div><span>Tax Treatment</span><strong>{viewProduct.taxBenefits}</strong></div>
            </div>
            <div className="inv-detail-notes">
              <strong>Exit & Withdrawal Rules:</strong> {viewProduct.exitConditions}
            </div>
            <div className="inv-disclaimer-banner" style={{ marginTop: "12px", marginBottom: "4px" }}>
              <Info size={16} />
              <span>
                Indicative figures for educational evaluation only. Market-linked returns are not guaranteed. Verify latest rates, expense ratios, and terms directly on the official website.
              </span>
            </div>
            <div className="inv-modal-actions">
              <button type="button" className="inv-btn-cancel" onClick={() => setViewProduct(null)}>
                Close
              </button>
              <button
                type="button"
                className="inv-action-btn"
                onClick={() => toggleCompare(viewProduct.id)}
              >
                <GitCompare size={14} />{" "}
                {compareIds.includes(viewProduct.id) ? "Remove from Compare" : "Add to Compare"}
              </button>
              <a
                href={viewProduct.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inv-btn-save"
                style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "6px" }}
              >
                Visit Official Website <ExternalLink size={14} />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
