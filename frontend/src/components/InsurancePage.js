import React, { useState, useEffect, useMemo } from "react";
import {
  Shield, ShieldCheck, ShieldAlert, HeartPulse, Plus, Search, Calendar,
  FileText, Trash2, Edit2, Eye, Sparkles, ExternalLink, GitCompare, X,
  RefreshCw, AlertTriangle, CheckCircle2, Info
} from "lucide-react";
import { apiRequest } from "../utils/apiConfig";
import { useLanguage } from "../context/LanguageContext";
import {
  EXPLORE_INSURANCE_CATEGORIES,
  EXPLORE_INSURANCE_PLANS
} from "../data/insuranceCatalog";
import "./InsurancePage.css";

const POLICY_CATEGORIES = [
  "All Policies",
  "Life Insurance",
  "Health Insurance",
  "Personal Accident",
  "Vehicle Insurance",
  "Home Insurance",
  "Travel Insurance",
  "Critical Illness"
];

const FREQ_MULTIPLIERS = {
  Monthly: 12,
  Quarterly: 4,
  "Half-Yearly": 2,
  Yearly: 1,
  "Single Premium": 1
};

const EMPTY_FORM = {
  category: "Health Insurance",
  provider: "",
  policyName: "",
  policyNumber: "",
  policyholderName: "",
  insuredMembers: "",
  status: "Active",
  coverageAmount: "",
  premiumAmount: "",
  paymentFrequency: "Yearly",
  startDate: new Date().toISOString().split("T")[0],
  nextRenewalDate: "",
  expiryDate: "",
  nomineeDetails: "",
  notes: "",
  documentUrl: "",
  categoryDetails: {
    planType: "Individual",
    policyTermYears: "",
    premiumPayingTerm: "",
    riders: "",
    roomRentLimit: "No Room Rent Capping",
    copayment: "0%",
    waitingPeriod: "",
    cashlessNetwork: "",
    vehicleRegNo: "",
    vehicleModel: "",
    idvAmount: "",
    ncbPercent: "",
    propertyAddress: "",
    propertyScope: "Structure + Contents",
    destination: "",
    tripEndDate: "",
    coveredConditions: ""
  }
};

const formatINR = (num) => "₹" + Math.round(Number(num) || 0).toLocaleString("en-IN");

const maskPolicyNo = (num) => {
  if (!num) return "Not Set";
  const str = String(num).trim();
  if (str.length <= 4) return str;
  return "XXXX-" + str.slice(-4);
};

const getAnnualizedPremium = (p) => {
  if (p.annualPremium !== undefined && p.annualPremium !== null && Number(p.annualPremium) >= 0) {
    return Number(p.annualPremium) || 0;
  }
  const amt = Number(p.premiumAmount) || 0;
  const mult = FREQ_MULTIPLIERS[p.paymentFrequency] || 1;
  return amt * mult;
};

const deriveDisplayStatus = (policy) => {
  if (policy.status === "Expired" || policy.status === "Lapsed") return policy.status;
  if (policy.nextRenewalDate) {
    const renewalMs = new Date(policy.nextRenewalDate).getTime();
    if (!Number.isNaN(renewalMs)) {
      const daysLeft = Math.ceil((renewalMs - Date.now()) / (1000 * 60 * 60 * 24));
      if (daysLeft < 0) return "Expired";
      if (daysLeft <= 30) return "Expiring Soon";
    }
  }
  return policy.status || "Active";
};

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

export default function InsurancePage({
  policies = [],
  profile = {},
  onPoliciesChange,
  onNavigateDocuments
}) {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState("active");
  const [policyList, setPolicyList] = useState(Array.isArray(policies) ? policies : []);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Active tab state
  const [selectedCategory, setSelectedCategory] = useState("All Policies");
  const [searchQuery, setSearchQuery] = useState("");
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [viewPolicy, setViewPolicy] = useState(null);

  // Explore tab state
  const [exploreCategory, setExploreCategory] = useState("all");
  const [exploreSearch, setExploreSearch] = useState("");
  const [exploreProvider, setExploreProvider] = useState("all");
  const [exploreBudget, setExploreBudget] = useState("all");
  const [exploreCoverageMin, setExploreCoverageMin] = useState("all");
  const [explorePolicyType, setExplorePolicyType] = useState("all");
  const [exploreFrequency, setExploreFrequency] = useState("all");
  const [viewPlan, setViewPlan] = useState(null);
  const [compareIds, setCompareIds] = useState([]);

  // AI Advisor inline analysis
  const [aiQuery, setAiQuery] = useState("");
  const [aiAnalysis, setAiAnalysis] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");

  useEffect(() => {
    setPolicyList(Array.isArray(policies) ? policies : []);
  }, [policies]);

  useEffect(() => {
    let mounted = true;
    const fetchLatest = async () => {
      const token = localStorage.getItem("token");
      if (!token) return;
      setLoading(true);
      try {
        const res = await apiRequest("get", "/api/insurance", null, getAuthHeaders());
        const list = Array.isArray(res.data?.policies) ? res.data.policies : [];
        if (mounted) {
          setPolicyList(list);
          if (typeof onPoliciesChange === "function") onPoliciesChange(list);
        }
      } catch (err) {
        console.error("Failed to fetch insurance policies:", err);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    fetchLatest();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 4 Summary Cards — exclude Expired & Lapsed, never double-count or conflate Health vs Life
  const summaryStats = useMemo(() => {
    let lifeCover = 0;
    let lifeCount = 0;
    let accidentCover = 0;
    let healthCover = 0;
    let healthIndividualCount = 0;
    let healthFloaterCount = 0;
    let annualPremiumTotal = 0;
    let expiringSoonCount = 0;
    let activeCount = 0;

    policyList.forEach((p) => {
      const status = deriveDisplayStatus(p);
      if (status === "Expiring Soon") expiringSoonCount += 1;

      const isUsable = status !== "Expired" && status !== "Lapsed";
      if (!isUsable) return;

      activeCount += 1;
      const cover = Number(p.coverageAmount) || 0;
      annualPremiumTotal += getAnnualizedPremium(p);

      if (p.category === "Life Insurance") {
        lifeCover += cover;
        lifeCount += 1;
      } else if (p.category === "Personal Accident") {
        accidentCover += cover;
      } else if (p.category === "Health Insurance") {
        healthCover += cover;
        const pType = (p.categoryDetails?.planType || "").toLowerCase();
        if (pType.includes("floater")) {
          healthFloaterCount += 1;
        } else {
          healthIndividualCount += 1;
        }
      }
    });

    const familyShieldTotal = lifeCover + accidentCover;
    return {
      familyShieldTotal,
      lifeCover,
      lifeCount,
      healthCover,
      healthIndividualCount,
      healthFloaterCount,
      annualPremiumTotal,
      expiringSoonCount,
      activeCount
    };
  }, [policyList]);

  const filteredPolicies = useMemo(() => {
    return policyList.filter((p) => {
      const matchesCat = selectedCategory === "All Policies" || p.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        (p.provider || "").toLowerCase().includes(q) ||
        (p.policyName || "").toLowerCase().includes(q) ||
        (p.policyholderName || "").toLowerCase().includes(q) ||
        (p.policyNumber || "").toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [policyList, selectedCategory, searchQuery]);

  const uniqueProviders = useMemo(() => {
    return Array.from(new Set(EXPLORE_INSURANCE_PLANS.map((p) => p.provider))).sort();
  }, []);

  const filteredPlans = useMemo(() => {
    return EXPLORE_INSURANCE_PLANS.filter((plan) => {
      if (exploreCategory !== "all" && plan.category !== exploreCategory) return false;
      if (exploreProvider !== "all" && plan.provider !== exploreProvider) return false;
      if (exploreBudget !== "all" && Number(plan.indicativePremium) > Number(exploreBudget)) return false;
      if (exploreCoverageMin !== "all" && Number(plan.coverageAmount) < Number(exploreCoverageMin)) {
        return false;
      }
      if (
        explorePolicyType !== "all" &&
        !plan.policyType.toLowerCase().includes(explorePolicyType.toLowerCase())
      ) {
        return false;
      }
      if (
        exploreFrequency !== "all" &&
        !plan.paymentFrequency.toLowerCase().includes(exploreFrequency.toLowerCase())
      ) {
        return false;
      }
      const q = exploreSearch.trim().toLowerCase();
      if (q) {
        const hay = `${plan.policyName} ${plan.provider} ${plan.keyBenefits} ${plan.policyType}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    exploreCategory,
    exploreProvider,
    exploreBudget,
    exploreCoverageMin,
    explorePolicyType,
    exploreFrequency,
    exploreSearch
  ]);

  const comparePlans = useMemo(() => {
    return EXPLORE_INSURANCE_PLANS.filter((p) => compareIds.includes(p.id));
  }, [compareIds]);

  const hasMixedCategoriesInCompare = useMemo(() => {
    const cats = new Set(comparePlans.map((p) => p.category));
    return cats.size > 1;
  }, [comparePlans]);

  const openAddModal = () => {
    setEditingPolicy(null);
    setFormData(EMPTY_FORM);
    setFormError("");
    setShowFormModal(true);
  };

  const openEditModal = (policy) => {
    setEditingPolicy(policy);
    setFormData({
      category: policy.category || "Health Insurance",
      provider: policy.provider || "",
      policyName: policy.policyName || "",
      policyNumber: policy.policyNumber || "",
      policyholderName: policy.policyholderName || "",
      insuredMembers: policy.insuredMembers || "",
      status: policy.status || "Active",
      coverageAmount: policy.coverageAmount ?? "",
      premiumAmount: policy.premiumAmount ?? "",
      paymentFrequency: policy.paymentFrequency || "Yearly",
      startDate: policy.startDate || "",
      nextRenewalDate: policy.nextRenewalDate || "",
      expiryDate: policy.expiryDate || "",
      nomineeDetails: policy.nomineeDetails || "",
      notes: policy.notes || "",
      documentUrl: policy.documentUrl || "",
      categoryDetails: {
        ...EMPTY_FORM.categoryDetails,
        ...(policy.categoryDetails || {})
      }
    });
    setFormError("");
    setShowFormModal(true);
  };

  const updateCategoryDetail = (field, val) => {
    setFormData((prev) => ({
      ...prev,
      categoryDetails: {
        ...prev.categoryDetails,
        [field]: val
      }
    }));
  };

  const handleSavePolicy = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!formData.provider.trim() || !formData.policyName.trim()) {
      setFormError("Insurance company and policy name are required.");
      return;
    }

    setSaving(true);
    try {
      let updatedList = policyList;
      if (editingPolicy) {
        const res = await apiRequest(
          "put",
          `/api/insurance/${editingPolicy.id}`,
          formData,
          getAuthHeaders()
        );
        const saved = res.data?.policy;
        updatedList = policyList.map((item) => (item.id === editingPolicy.id ? saved : item));
      } else {
        const res = await apiRequest("post", "/api/insurance", formData, getAuthHeaders());
        const saved = res.data?.policy;
        updatedList = [saved, ...policyList];
      }
      setPolicyList(updatedList);
      if (typeof onPoliciesChange === "function") onPoliciesChange(updatedList);
      setShowFormModal(false);
      setEditingPolicy(null);
    } catch (err) {
      console.error("Save insurance error:", err);
      setFormError(err.response?.data?.msg || "Failed to save policy. Please ensure you are signed in.");
    } finally {
      setSaving(false);
    }
  };

  const handleQuickRenew = async (policy) => {
    const baseDate = policy.nextRenewalDate ? new Date(policy.nextRenewalDate) : new Date();
    const nextYr = new Date(baseDate);
    nextYr.setFullYear(nextYr.getFullYear() + 1);
    const nextRenewalStr = nextYr.toISOString().split("T")[0];

    try {
      const res = await apiRequest(
        "put",
        `/api/insurance/${policy.id}`,
        {
          ...policy,
          status: "Active",
          nextRenewalDate: nextRenewalStr,
          expiryDate: nextRenewalStr
        },
        getAuthHeaders()
      );
      const saved = res.data?.policy;
      const updatedList = policyList.map((item) => (item.id === policy.id ? saved : item));
      setPolicyList(updatedList);
      if (typeof onPoliciesChange === "function") onPoliciesChange(updatedList);
    } catch (err) {
      console.error("Quick renew failed:", err);
      alert("Unable to renew policy right now.");
    }
  };

  const handleDeletePolicy = async (id) => {
    if (!window.confirm("Delete this insurance policy permanently?")) return;
    try {
      await apiRequest("delete", `/api/insurance/${id}`, null, getAuthHeaders());
      const updatedList = policyList.filter((item) => item.id !== id);
      setPolicyList(updatedList);
      if (viewPolicy?.id === id) setViewPolicy(null);
      if (typeof onPoliciesChange === "function") onPoliciesChange(updatedList);
    } catch (err) {
      console.error("Delete insurance error:", err);
      alert(err.response?.data?.msg || "Failed to delete policy.");
    }
  };

  const toggleComparePlan = (planId) => {
    setCompareIds((prev) => {
      if (prev.includes(planId)) return prev.filter((id) => id !== planId);
      if (prev.length >= 4) {
        alert("You can compare up to 4 insurance plans at once.");
        return prev;
      }
      return [...prev, planId];
    });
  };

  const handleAnalyzeWithAI = async (customPrompt) => {
    setAiLoading(true);
    setAiError("");
    setAiAnalysis("");

    const activeSummary =
      policyList.length > 0
        ? policyList
            .map(
              (p) =>
                `${p.category}: ${p.policyName} (${p.provider}), Status: ${deriveDisplayStatus(p)}, Cover: ₹${p.coverageAmount}, Annual Premium: ₹${getAnnualizedPremium(p)}`
            )
            .join("; ")
        : "No existing policies recorded yet.";

    const comparedSummary =
      comparePlans.length > 0
        ? comparePlans
            .map(
              (p) =>
                `${p.policyName} by ${p.provider} (${p.category}, ${p.policyType}, Sum Assured: ${p.coverageLabel}, Indicative Premium: ${p.premiumLabel}, Waiting: ${p.waitingPeriod}, Co-pay: ${p.copayment})`
            )
            .join(" | ")
        : "No plans specifically selected for comparison.";

    const promptText =
      customPrompt ||
      aiQuery.trim() ||
      (comparePlans.length > 0
        ? `Compare these Indian insurance plans in the context of my protection gap, dependents, income, and current policies (${activeSummary}): ${comparedSummary}. Clearly explain waiting periods, co-pay, exclusions, and claim rules.`
        : `Evaluate my overall insurance protection gap (Life Term Cover, Family Health Floater, Critical Illness, Personal Accident) given my active policies: ${activeSummary}. Explain separate needs for Term Life vs Health without conflating them.`);

    try {
      const res = await apiRequest(
        "post",
        "/api/chat",
        {
          message: promptText,
          userId: profile?.email || localStorage.getItem("userEmail") || "guest",
          userProfile: {
            ...profile,
            activeInsurancePolicies: policyList.length,
            lifeCoverage: summaryStats.lifeCover,
            healthCoverage: summaryStats.healthCover,
            annualInsurancePremium: summaryStats.annualPremiumTotal
          }
        },
        getAuthHeaders()
      );
      setAiAnalysis(res.data?.reply || "No analysis returned.");
    } catch (err) {
      console.error("AI insurance analysis error:", err);
      setAiError("Unable to reach FinTwin AI Advisor right now. Please try again.");
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="insurance-page-container">
      {/* HEADER */}
      <div className="ins-header">
        <div>
          <h2>{t("ins_title", "Insurance Management & Explorer")}</h2>
          <p>
            {t(
              "ins_subtitle",
              "Track your existing insurance policies, monitor coverage and premiums, protect your family and explore insurance plans across India."
            )}
          </p>
        </div>
        <button type="button" className="add-ins-btn" onClick={openAddModal}>
          <Plus size={18} />
          <span>{t("ins_add_policy", "Add Insurance Policy")}</span>
        </button>
      </div>

      {/* 4 PROTECTION SUMMARY CARDS */}
      <div className="ins-summary-grid">
        <div className="ins-summary-card highlight">
          <div className="ins-card-top">
            <span>{t("ins_family_shield", "Total Family Protection Shield")}</span>
            <ShieldCheck size={18} className="ins-icon-primary" />
          </div>
          <h3>{formatINR(summaryStats.familyShieldTotal)}</h3>
          <small>Active Life + Personal Accident Cover</small>
        </div>

        <div className="ins-summary-card">
          <div className="ins-card-top">
            <span>{t("ins_life_cover", "Total Life Insurance Coverage")}</span>
            <Shield size={18} className="ins-icon-muted" />
          </div>
          <h3>{formatINR(summaryStats.lifeCover)}</h3>
          <small>
            {summaryStats.lifeCount} Active {summaryStats.lifeCount === 1 ? "Life Policy" : "Life Policies"}
          </small>
        </div>

        <div className="ins-summary-card">
          <div className="ins-card-top">
            <span>{t("ins_health_cover", "Total Health Insurance Coverage")}</span>
            <HeartPulse size={18} className="ins-icon-green" />
          </div>
          <h3>{formatINR(summaryStats.healthCover)}</h3>
          <small>
            {summaryStats.healthIndividualCount} Individual • {summaryStats.healthFloaterCount} Family Floater (Non-duplicating)
          </small>
        </div>

        <div className="ins-summary-card">
          <div className="ins-card-top">
            <span>{t("ins_annual_premium", "Total Annual Premium")}</span>
            <Calendar size={18} className="ins-icon-amber" />
          </div>
          <h3>{formatINR(summaryStats.annualPremiumTotal)}</h3>
          <small>
            {summaryStats.expiringSoonCount > 0 ? (
              <span className="ins-warn-inline">
                {summaryStats.expiringSoonCount} renewal due within 30 days
              </span>
            ) : (
              `${summaryStats.activeCount} Active Policies (Annualized)`
            )}
          </small>
        </div>
      </div>

      {/* SUBNAV TABS (LoansPage pattern) */}
      <div className="ins-subnav-tabs">
        <button
          type="button"
          className={`ins-subnav-btn ${activeTab === "active" ? "active" : ""}`}
          onClick={() => setActiveTab("active")}
        >
          {t("ins_tab_active", "My Active Insurances")} ({policyList.length})
        </button>
        <button
          type="button"
          className={`ins-subnav-btn ${activeTab === "explore" ? "active" : ""}`}
          onClick={() => setActiveTab("explore")}
        >
          {t("ins_tab_explore", "Explore & Compare Insurance Plans")} ({EXPLORE_INSURANCE_PLANS.length})
        </button>
      </div>

      {/* TAB 1: MY ACTIVE INSURANCES */}
      {activeTab === "active" && (
        <div className="ins-active-section">
          <div className="ins-toolbar">
            <div className="ins-cat-pills">
              {POLICY_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`ins-pill ${selectedCategory === cat ? "active" : ""}`}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="ins-search-box">
              <Search size={16} />
              <input
                type="text"
                placeholder="Search company, policy name, holder..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          {loading ? (
            <div className="ins-empty-state">
              <Shield size={36} />
              <h4>Loading insurance policies...</h4>
              <p>Fetching your registered policies from FinTwin.</p>
            </div>
          ) : filteredPolicies.length === 0 ? (
            <div className="ins-empty-state">
              <ShieldAlert size={40} />
              <h4>
                {policyList.length === 0
                  ? "No Insurance Policies Registered Yet"
                  : "No Policies Match Your Filter"}
              </h4>
              <p>
                {policyList.length === 0
                  ? "Add your active Life, Health, Motor, Home, Personal Accident, or Critical Illness policies to monitor family protection and upcoming renewals."
                  : "Try switching categories or clearing your search query."}
              </p>
              <div className="ins-empty-actions">
                <button type="button" className="add-ins-btn" onClick={openAddModal}>
                  <Plus size={16} /> Add Insurance Policy
                </button>
                {policyList.length === 0 && (
                  <button
                    type="button"
                    className="ins-secondary-btn"
                    onClick={() => setActiveTab("explore")}
                  >
                    Explore Insurance Plans
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="ins-cards-grid">
              {filteredPolicies.map((pol) => {
                const displayStatus = deriveDisplayStatus(pol);
                const statusClass =
                  displayStatus === "Expired" || displayStatus === "Lapsed"
                    ? "expired"
                    : displayStatus === "Expiring Soon"
                    ? "expiring"
                    : "active";
                const annualPrem = getAnnualizedPremium(pol);

                return (
                  <div key={pol.id} className="ins-policy-card">
                    <div className="ins-policy-top">
                      <span className="ins-cat-badge">{pol.category}</span>
                      <span className={`ins-status-badge ${statusClass}`}>{displayStatus}</span>
                    </div>

                    <h4 className="ins-policy-title">{pol.policyName}</h4>
                    <p className="ins-policy-sub">
                      {pol.provider} • Policy #{maskPolicyNo(pol.policyNumber)}
                    </p>

                    <div className="ins-holder-strip">
                      <span>Holder: <strong>{pol.policyholderName || "Self"}</strong></span>
                      {pol.insuredMembers && (
                        <span>Insured: <strong>{pol.insuredMembers}</strong></span>
                      )}
                    </div>

                    <div className="ins-policy-metrics">
                      <div>
                        <span>Sum Assured</span>
                        <strong>{formatINR(pol.coverageAmount)}</strong>
                      </div>
                      <div>
                        <span>Annualized Premium</span>
                        <strong>{formatINR(annualPrem)}/yr</strong>
                      </div>
                      <div>
                        <span>Billing</span>
                        <strong>
                          {formatINR(pol.premiumAmount)} ({pol.paymentFrequency || "Yearly"})
                        </strong>
                      </div>
                    </div>

                    <div className="ins-dates-row">
                      <span>
                        Start: {pol.startDate ? new Date(pol.startDate).toLocaleDateString("en-IN") : "—"}
                      </span>
                      <span>
                        Renewal:{" "}
                        {pol.nextRenewalDate
                          ? new Date(pol.nextRenewalDate).toLocaleDateString("en-IN")
                          : "—"}
                      </span>
                      {pol.expiryDate && (
                        <span>Expiry: {new Date(pol.expiryDate).toLocaleDateString("en-IN")}</span>
                      )}
                    </div>

                    {displayStatus === "Expiring Soon" && (
                      <div className="ins-renewal-alert">
                        <AlertTriangle size={14} /> Renewal due within 30 days — keep coverage active!
                      </div>
                    )}

                    <div className="ins-card-actions">
                      <button
                        type="button"
                        className="ins-btn-sm"
                        onClick={() => setViewPolicy(pol)}
                      >
                        <Eye size={14} /> View
                      </button>
                      <button
                        type="button"
                        className="ins-btn-sm"
                        onClick={() => openEditModal(pol)}
                      >
                        <Edit2 size={14} /> Edit
                      </button>
                      {(displayStatus === "Expiring Soon" || displayStatus === "Expired") && (
                        <button
                          type="button"
                          className="ins-btn-sm primary"
                          onClick={() => handleQuickRenew(pol)}
                        >
                          <RefreshCw size={13} /> Renew (+1 Yr)
                        </button>
                      )}
                      {typeof onNavigateDocuments === "function" && (
                        <button
                          type="button"
                          className="ins-btn-sm"
                          onClick={onNavigateDocuments}
                          title="Open Documents Vault"
                        >
                          <FileText size={14} /> Docs
                        </button>
                      )}
                      <button
                        type="button"
                        className="ins-btn-del"
                        onClick={() => handleDeletePolicy(pol.id)}
                        title="Delete Policy"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: EXPLORE & COMPARE INSURANCE PLANS */}
      {activeTab === "explore" && (
        <div className="ins-explore-section">
          <div className="ins-disclaimer-banner">
            <Info size={18} />
            <span>
              Plan premiums and coverage labels below are indicative reference illustrations for educational evaluation — actual premiums depend on age, city tier, medical underwriting, and riders. Official insurer CSR disclosures are published in IRDAI Annual Reports. Verify final terms on official insurer portals before purchase.
            </span>
          </div>

          <div className="ins-cat-pills" style={{ marginBottom: "12px" }}>
            {EXPLORE_INSURANCE_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`ins-pill ${exploreCategory === cat.id ? "active" : ""}`}
                onClick={() => setExploreCategory(cat.id)}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="ins-explore-filters">
            <div className="ins-search-box">
              <Search size={16} />
              <input
                type="text"
                placeholder="Search plan, company, benefit..."
                value={exploreSearch}
                onChange={(e) => setExploreSearch(e.target.value)}
              />
            </div>

            <select value={exploreProvider} onChange={(e) => setExploreProvider(e.target.value)}>
              <option value="all">All Insurance Companies</option>
              {uniqueProviders.map((prov) => (
                <option key={prov} value={prov}>
                  {prov}
                </option>
              ))}
            </select>

            <select value={exploreBudget} onChange={(e) => setExploreBudget(e.target.value)}>
              <option value="all">Any Annual Premium</option>
              <option value="10000">Budget ≤ ₹10,000/yr</option>
              <option value="15000">Budget ≤ ₹15,000/yr</option>
              <option value="25000">Budget ≤ ₹25,000/yr</option>
            </select>

            <select value={exploreCoverageMin} onChange={(e) => setExploreCoverageMin(e.target.value)}>
              <option value="all">Any Sum Assured</option>
              <option value="500000">Cover ≥ ₹5 Lakh</option>
              <option value="1000000">Cover ≥ ₹10 Lakh</option>
              <option value="10000000">Cover ≥ ₹1 Crore</option>
            </select>

            <select value={explorePolicyType} onChange={(e) => setExplorePolicyType(e.target.value)}>
              <option value="all">All Policy Types</option>
              <option value="Individual">Individual</option>
              <option value="Family">Family Floater</option>
              <option value="Pure Term">Pure Term Life</option>
              <option value="Comprehensive">Comprehensive</option>
            </select>

            <select value={exploreFrequency} onChange={(e) => setExploreFrequency(e.target.value)}>
              <option value="all">All Frequencies</option>
              <option value="Monthly">Monthly Supported</option>
              <option value="Yearly">Yearly Supported</option>
            </select>
          </div>

          {/* SIDE-BY-SIDE COMPARISON PANEL */}
          {comparePlans.length > 0 && (
            <div className="ins-compare-panel">
              <div className="ins-compare-head">
                <div>
                  <h4>
                    <GitCompare size={18} /> Side-by-Side Plan Comparison ({comparePlans.length}/4)
                  </h4>
                  <p>Compare benefits, exclusions, waiting periods, co-pay, and claim disclosure notes.</p>
                </div>
                <div className="ins-compare-actions">
                  <button
                    type="button"
                    className="ins-ai-btn"
                    onClick={() => handleAnalyzeWithAI()}
                    disabled={aiLoading}
                  >
                    <Sparkles size={15} /> {aiLoading ? "Analyzing..." : "Analyze with AI Advisor"}
                  </button>
                  <button
                    type="button"
                    className="ins-secondary-btn"
                    onClick={() => setCompareIds([])}
                  >
                    Clear All
                  </button>
                </div>
              </div>

              {hasMixedCategoriesInCompare && (
                <div className="ins-mixed-warning">
                  <AlertTriangle size={16} />
                  <span>
                    Notice: Your comparison includes plans from different insurance categories (e.g., Life vs Health vs Motor). Life sum assured and Health indemnity limits serve completely different financial risks and are not interchangeable.
                  </span>
                </div>
              )}

              <div className="ins-compare-table-wrap">
                <table className="ins-compare-table">
                  <thead>
                    <tr>
                      <th>Attribute</th>
                      {comparePlans.map((p) => (
                        <th key={p.id}>
                          <div className="ins-comp-col-head">
                            <span>{p.policyName}</span>
                            <button type="button" onClick={() => toggleComparePlan(p.id)} title="Remove">
                              <X size={14} />
                            </button>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Insurance Company</td>
                      {comparePlans.map((p) => <td key={p.id}>{p.provider}</td>)}
                    </tr>
                    <tr>
                      <td>Category & Policy Type</td>
                      {comparePlans.map((p) => <td key={p.id}>{p.category} ({p.policyType})</td>)}
                    </tr>
                    <tr>
                      <td>Entry Age</td>
                      {comparePlans.map((p) => <td key={p.id}>{p.entryAge}</td>)}
                    </tr>
                    <tr>
                      <td>Sum Assured / Cover</td>
                      {comparePlans.map((p) => <td key={p.id}><strong>{p.coverageLabel}</strong></td>)}
                    </tr>
                    <tr>
                      <td>Indicative Annual Premium</td>
                      {comparePlans.map((p) => <td key={p.id}><strong>{p.premiumLabel}</strong></td>)}
                    </tr>
                    <tr>
                      <td>Duration & Frequency</td>
                      {comparePlans.map((p) => <td key={p.id}>{p.policyDuration} • {p.paymentFrequency}</td>)}
                    </tr>
                    <tr>
                      <td>Waiting Period</td>
                      {comparePlans.map((p) => <td key={p.id}>{p.waitingPeriod}</td>)}
                    </tr>
                    <tr>
                      <td>Room Rent / Co-pay</td>
                      {comparePlans.map((p) => <td key={p.id}>{p.roomRentLimit} • Co-pay: {p.copayment}</td>)}
                    </tr>
                    <tr>
                      <td>Pre-Existing Coverage</td>
                      {comparePlans.map((p) => <td key={p.id}>{p.preExistingCoverage}</td>)}
                    </tr>
                    <tr>
                      <td>Key Benefits</td>
                      {comparePlans.map((p) => <td key={p.id}>{p.keyBenefits}</td>)}
                    </tr>
                    <tr>
                      <td>Major Exclusions</td>
                      {comparePlans.map((p) => <td key={p.id}>{p.majorExclusions}</td>)}
                    </tr>
                    <tr>
                      <td>Claim Verification</td>
                      {comparePlans.map((p) => <td key={p.id}>{p.claimSettlementNote}</td>)}
                    </tr>
                    <tr>
                      <td>Official Portal</td>
                      {comparePlans.map((p) => (
                        <td key={p.id}>
                          <a
                            href={p.officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ins-official-link"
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

          {/* EXPLORE PLAN CARDS */}
          <div className="ins-catalog-grid">
            {filteredPlans.map((plan) => {
              const isSelected = compareIds.includes(plan.id);
              return (
                <div key={plan.id} className="ins-catalog-card">
                  <div className="ins-policy-top">
                    <span className="ins-cat-badge">{plan.category}</span>
                    <span className="ins-type-pill">{plan.policyType}</span>
                  </div>

                  <h4 className="ins-policy-title">{plan.policyName}</h4>
                  <p className="ins-policy-sub">
                    {plan.provider} • Entry Age: {plan.entryAge}
                  </p>

                  <div className="ins-cat-stats">
                    <div>
                      <span>Indicative Cover</span>
                      <strong>{plan.coverageLabel}</strong>
                    </div>
                    <div>
                      <span>Indicative Premium</span>
                      <strong>{plan.premiumLabel}</strong>
                    </div>
                    <div>
                      <span>Waiting Period</span>
                      <strong>{plan.waitingPeriod}</strong>
                    </div>
                  </div>

                  <p className="ins-plan-benefits">
                    <CheckCircle2 size={14} /> {plan.keyBenefits}
                  </p>

                  <p className="ins-csr-note">
                    <Info size={13} /> {plan.claimSettlementNote}
                  </p>

                  <div className="ins-card-actions">
                    <button
                      type="button"
                      className="ins-btn-sm"
                      onClick={() => setViewPlan(plan)}
                    >
                      <Eye size={14} /> View Details
                    </button>
                    <button
                      type="button"
                      className={`ins-btn-sm ${isSelected ? "primary" : ""}`}
                      onClick={() => toggleComparePlan(plan.id)}
                    >
                      <GitCompare size={14} /> {isSelected ? "In Compare" : "Compare"}
                    </button>
                    <a
                      href={plan.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ins-portal-btn"
                    >
                      Official Site <ExternalLink size={13} />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ANALYZE WITH AI ADVISOR */}
          <div className="ins-ai-panel">
            <div className="ins-ai-head">
              <h4>
                <Sparkles size={18} /> Analyze Protection Gaps & Plans with FinTwin AI Advisor
              </h4>
              <p>
                Evaluate ideal Term Life coverage (typically 10–15x annual income + liabilities), Family Health Floater adequacy, waiting periods, and tax benefits under Sections 80C / 80D.
              </p>
            </div>
            <div className="ins-ai-input-row">
              <input
                type="text"
                placeholder="e.g., Is ₹10L family floater health cover sufficient along with my corporate group policy?"
                value={aiQuery}
                onChange={(e) => setAiQuery(e.target.value)}
              />
              <button
                type="button"
                className="ins-ai-btn"
                onClick={() => handleAnalyzeWithAI(aiQuery)}
                disabled={aiLoading}
              >
                <Sparkles size={15} /> {aiLoading ? "Analyzing..." : "Ask AI Advisor"}
              </button>
            </div>
            {aiError && <p className="ins-ai-error">{aiError}</p>}
            {aiAnalysis && (
              <div className="ins-ai-response">
                <pre>{aiAnalysis}</pre>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ADD / EDIT POLICY MODAL WITH DYNAMIC CATEGORY-SPECIFIC FIELDS */}
      {showFormModal && (
        <div className="ins-modal-backdrop" onClick={() => setShowFormModal(false)}>
          <div className="ins-modal-box ins-modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="ins-modal-head">
              <h3>{editingPolicy ? "Edit Insurance Policy" : "Add Insurance Policy"}</h3>
              <button type="button" onClick={() => setShowFormModal(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSavePolicy}>
              {formError && <div className="ins-form-error">{formError}</div>}

              <div className="ins-form-grid">
                <div className="ins-form-group">
                  <label>Insurance Category *</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  >
                    {POLICY_CATEGORIES.filter((c) => c !== "All Policies").map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="ins-form-group">
                  <label>Insurance Company *</label>
                  <input
                    type="text"
                    placeholder="e.g., HDFC ERGO / LIC / Star Health"
                    value={formData.provider}
                    onChange={(e) => setFormData({ ...formData, provider: e.target.value })}
                    required
                  />
                </div>

                <div className="ins-form-group">
                  <label>Policy / Plan Name *</label>
                  <input
                    type="text"
                    placeholder="e.g., Optima Secure Family Floater"
                    value={formData.policyName}
                    onChange={(e) => setFormData({ ...formData, policyName: e.target.value })}
                    required
                  />
                </div>

                <div className="ins-form-group">
                  <label>Policy Number</label>
                  <input
                    type="text"
                    placeholder="Stored & masked cleanly on card"
                    value={formData.policyNumber}
                    onChange={(e) => setFormData({ ...formData, policyNumber: e.target.value })}
                  />
                </div>

                <div className="ins-form-group">
                  <label>Policyholder Name</label>
                  <input
                    type="text"
                    placeholder="e.g., Self / Spouse / Parent"
                    value={formData.policyholderName}
                    onChange={(e) => setFormData({ ...formData, policyholderName: e.target.value })}
                  />
                </div>

                <div className="ins-form-group">
                  <label>Insured Members</label>
                  <input
                    type="text"
                    placeholder="e.g., Self, Spouse & 1 Child"
                    value={formData.insuredMembers}
                    onChange={(e) => setFormData({ ...formData, insuredMembers: e.target.value })}
                  />
                </div>

                <div className="ins-form-group">
                  <label>Sum Assured / Coverage (₹) *</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="1000000"
                    value={formData.coverageAmount}
                    onChange={(e) => setFormData({ ...formData, coverageAmount: e.target.value })}
                    required
                  />
                </div>

                <div className="ins-form-group">
                  <label>Premium Amount (₹) *</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="18500"
                    value={formData.premiumAmount}
                    onChange={(e) => setFormData({ ...formData, premiumAmount: e.target.value })}
                    required
                  />
                </div>

                <div className="ins-form-group">
                  <label>Payment Frequency</label>
                  <select
                    value={formData.paymentFrequency}
                    onChange={(e) => setFormData({ ...formData, paymentFrequency: e.target.value })}
                  >
                    <option value="Yearly">Yearly</option>
                    <option value="Half-Yearly">Half-Yearly</option>
                    <option value="Quarterly">Quarterly</option>
                    <option value="Monthly">Monthly</option>
                    <option value="Single Premium">Single Premium</option>
                  </select>
                </div>

                <div className="ins-form-group">
                  <label>Policy Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  >
                    <option value="Active">Active</option>
                    <option value="Expiring Soon">Expiring Soon</option>
                    <option value="Expired">Expired</option>
                    <option value="Lapsed">Lapsed</option>
                  </select>
                </div>

                <div className="ins-form-group">
                  <label>Start Date</label>
                  <input
                    type="date"
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                  />
                </div>

                <div className="ins-form-group">
                  <label>Next Renewal Date</label>
                  <input
                    type="date"
                    value={formData.nextRenewalDate}
                    onChange={(e) => setFormData({ ...formData, nextRenewalDate: e.target.value })}
                  />
                </div>

                <div className="ins-form-group">
                  <label>Maturity / Expiry Date</label>
                  <input
                    type="date"
                    value={formData.expiryDate}
                    onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
                  />
                </div>

                <div className="ins-form-group">
                  <label>Nominee Details</label>
                  <input
                    type="text"
                    placeholder="Nominee name & relationship"
                    value={formData.nomineeDetails}
                    onChange={(e) => setFormData({ ...formData, nomineeDetails: e.target.value })}
                  />
                </div>
              </div>

              {/* DYNAMIC CATEGORY-SPECIFIC SUBFORM */}
              <div className="ins-category-subform">
                <h5>{formData.category} Specific Details</h5>
                <div className="ins-form-grid">
                  {formData.category === "Life Insurance" && (
                    <>
                      <div className="ins-form-group">
                        <label>Life Plan Type</label>
                        <select
                          value={formData.categoryDetails.planType}
                          onChange={(e) => updateCategoryDetail("planType", e.target.value)}
                        >
                          <option value="Pure Term">Pure Term Plan</option>
                          <option value="Whole Life">Whole Life</option>
                          <option value="Endowment">Endowment</option>
                          <option value="ULIP">ULIP</option>
                        </select>
                      </div>
                      <div className="ins-form-group">
                        <label>Policy Term (Years)</label>
                        <input
                          type="number"
                          placeholder="30"
                          value={formData.categoryDetails.policyTermYears}
                          onChange={(e) => updateCategoryDetail("policyTermYears", e.target.value)}
                        />
                      </div>
                      <div className="ins-form-group">
                        <label>Premium Paying Term (Years)</label>
                        <input
                          type="number"
                          placeholder="20"
                          value={formData.categoryDetails.premiumPayingTerm}
                          onChange={(e) => updateCategoryDetail("premiumPayingTerm", e.target.value)}
                        />
                      </div>
                      <div className="ins-form-group">
                        <label>Riders Included</label>
                        <input
                          type="text"
                          placeholder="e.g., Accidental Death, Critical Illness"
                          value={formData.categoryDetails.riders}
                          onChange={(e) => updateCategoryDetail("riders", e.target.value)}
                        />
                      </div>
                    </>
                  )}

                  {formData.category === "Health Insurance" && (
                    <>
                      <div className="ins-form-group">
                        <label>Coverage Structure</label>
                        <select
                          value={formData.categoryDetails.planType}
                          onChange={(e) => updateCategoryDetail("planType", e.target.value)}
                        >
                          <option value="Individual">Individual</option>
                          <option value="Family Floater">Family Floater</option>
                          <option value="Super Top-Up">Super Top-Up</option>
                        </select>
                      </div>
                      <div className="ins-form-group">
                        <label>Room Rent Limit</label>
                        <input
                          type="text"
                          placeholder="e.g., Single Private AC / No Cap"
                          value={formData.categoryDetails.roomRentLimit}
                          onChange={(e) => updateCategoryDetail("roomRentLimit", e.target.value)}
                        />
                      </div>
                      <div className="ins-form-group">
                        <label>Co-payment / Deductible</label>
                        <input
                          type="text"
                          placeholder="e.g., 0% or ₹25,000"
                          value={formData.categoryDetails.copayment}
                          onChange={(e) => updateCategoryDetail("copayment", e.target.value)}
                        />
                      </div>
                      <div className="ins-form-group">
                        <label>PED / Specific Waiting Period</label>
                        <input
                          type="text"
                          placeholder="e.g., 3 Years PED"
                          value={formData.categoryDetails.waitingPeriod}
                          onChange={(e) => updateCategoryDetail("waitingPeriod", e.target.value)}
                        />
                      </div>
                    </>
                  )}

                  {formData.category === "Vehicle Insurance" && (
                    <>
                      <div className="ins-form-group">
                        <label>Vehicle Registration No.</label>
                        <input
                          type="text"
                          placeholder="e.g., KA-01-AB-1234"
                          value={formData.categoryDetails.vehicleRegNo}
                          onChange={(e) => updateCategoryDetail("vehicleRegNo", e.target.value)}
                        />
                      </div>
                      <div className="ins-form-group">
                        <label>Vehicle Make & Model</label>
                        <input
                          type="text"
                          placeholder="e.g., Hyundai Creta SX"
                          value={formData.categoryDetails.vehicleModel}
                          onChange={(e) => updateCategoryDetail("vehicleModel", e.target.value)}
                        />
                      </div>
                      <div className="ins-form-group">
                        <label>Motor Policy Type</label>
                        <select
                          value={formData.categoryDetails.planType}
                          onChange={(e) => updateCategoryDetail("planType", e.target.value)}
                        >
                          <option value="Comprehensive">Comprehensive (Own Damage + TP)</option>
                          <option value="Zero Depreciation">Comprehensive + Zero Dep</option>
                          <option value="Third Party Only">Third Party Only</option>
                        </select>
                      </div>
                      <div className="ins-form-group">
                        <label>IDV (₹) / NCB (%)</label>
                        <input
                          type="text"
                          placeholder="e.g., IDV ₹8,50,000 • NCB 35%"
                          value={formData.categoryDetails.idvAmount}
                          onChange={(e) => updateCategoryDetail("idvAmount", e.target.value)}
                        />
                      </div>
                    </>
                  )}

                  {formData.category === "Home Insurance" && (
                    <>
                      <div className="ins-form-group">
                        <label>Insured Property Address / City</label>
                        <input
                          type="text"
                          placeholder="Apartment / House city & locality"
                          value={formData.categoryDetails.propertyAddress}
                          onChange={(e) => updateCategoryDetail("propertyAddress", e.target.value)}
                        />
                      </div>
                      <div className="ins-form-group">
                        <label>Coverage Scope</label>
                        <select
                          value={formData.categoryDetails.propertyScope}
                          onChange={(e) => updateCategoryDetail("propertyScope", e.target.value)}
                        >
                          <option value="Structure + Contents">Structure + Household Contents</option>
                          <option value="Building Structure Only">Building Structure Only</option>
                          <option value="Tenant Contents Only">Tenant Contents Only</option>
                        </select>
                      </div>
                    </>
                  )}

                  {formData.category === "Travel Insurance" && (
                    <>
                      <div className="ins-form-group">
                        <label>Destination / Region</label>
                        <input
                          type="text"
                          placeholder="e.g., Schengen Europe / Worldwide"
                          value={formData.categoryDetails.destination}
                          onChange={(e) => updateCategoryDetail("destination", e.target.value)}
                        />
                      </div>
                      <div className="ins-form-group">
                        <label>Trip Return Date</label>
                        <input
                          type="date"
                          value={formData.categoryDetails.tripEndDate}
                          onChange={(e) => updateCategoryDetail("tripEndDate", e.target.value)}
                        />
                      </div>
                    </>
                  )}

                  {(formData.category === "Personal Accident" ||
                    formData.category === "Critical Illness") && (
                    <>
                      <div className="ins-form-group">
                        <label>Covered Events / Illnesses</label>
                        <input
                          type="text"
                          placeholder="e.g., 40 Major Critical Illnesses / PTD"
                          value={formData.categoryDetails.coveredConditions}
                          onChange={(e) => updateCategoryDetail("coveredConditions", e.target.value)}
                        />
                      </div>
                      <div className="ins-form-group">
                        <label>Waiting / Survival Period</label>
                        <input
                          type="text"
                          placeholder="e.g., 90-day waiting, 30-day survival"
                          value={formData.categoryDetails.waitingPeriod}
                          onChange={(e) => updateCategoryDetail("waitingPeriod", e.target.value)}
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="ins-form-group" style={{ marginTop: "10px" }}>
                <label>Policy Notes & Agent / Portal Reference</label>
                <textarea
                  rows="2"
                  placeholder="Optional TPA helpline, employer group top-up note, or exclusions reminder..."
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                />
              </div>

              <div className="ins-modal-actions">
                <button
                  type="button"
                  className="ins-btn-cancel"
                  onClick={() => setShowFormModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="ins-btn-save" disabled={saving}>
                  {saving ? "Saving..." : editingPolicy ? "Update Policy" : "Save Policy"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VIEW ACTIVE POLICY DETAILS MODAL */}
      {viewPolicy && (
        <div className="ins-modal-backdrop" onClick={() => setViewPolicy(null)}>
          <div className="ins-modal-box ins-modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="ins-modal-head">
              <h3>{viewPolicy.policyName}</h3>
              <button type="button" onClick={() => setViewPolicy(null)}>
                <X size={18} />
              </button>
            </div>
            <p className="ins-modal-sub">
              {viewPolicy.provider} • {viewPolicy.category} • Policy #{maskPolicyNo(viewPolicy.policyNumber)}
            </p>
            <div className="ins-detail-grid">
              <div><span>Policyholder</span><strong>{viewPolicy.policyholderName || "Self"}</strong></div>
              <div><span>Insured Members</span><strong>{viewPolicy.insuredMembers || "Self"}</strong></div>
              <div><span>Sum Assured</span><strong>{formatINR(viewPolicy.coverageAmount)}</strong></div>
              <div><span>Annualized Premium</span><strong>{formatINR(getAnnualizedPremium(viewPolicy))}/yr</strong></div>
              <div><span>Billing Frequency</span><strong>{formatINR(viewPolicy.premiumAmount)} ({viewPolicy.paymentFrequency || "Yearly"})</strong></div>
              <div><span>Status</span><strong>{deriveDisplayStatus(viewPolicy)}</strong></div>
              <div><span>Start Date</span><strong>{viewPolicy.startDate || "—"}</strong></div>
              <div><span>Next Renewal</span><strong>{viewPolicy.nextRenewalDate || "—"}</strong></div>
              <div><span>Expiry Date</span><strong>{viewPolicy.expiryDate || "—"}</strong></div>
              <div><span>Nominee</span><strong>{viewPolicy.nomineeDetails || "Not Specified"}</strong></div>
            </div>
            {viewPolicy.notes && (
              <div className="ins-detail-notes">
                <strong>Notes:</strong> {viewPolicy.notes}
              </div>
            )}
            <div className="ins-modal-actions">
              <button type="button" className="ins-btn-cancel" onClick={() => setViewPolicy(null)}>
                Close
              </button>
              <button
                type="button"
                className="ins-btn-save"
                onClick={() => {
                  const target = viewPolicy;
                  setViewPolicy(null);
                  openEditModal(target);
                }}
              >
                Edit Policy
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW EXPLORE PLAN DETAILS MODAL */}
      {viewPlan && (
        <div className="ins-modal-backdrop" onClick={() => setViewPlan(null)}>
          <div className="ins-modal-box ins-modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="ins-modal-head">
              <h3>{viewPlan.policyName}</h3>
              <button type="button" onClick={() => setViewPlan(null)}>
                <X size={18} />
              </button>
            </div>
            <p className="ins-modal-sub">
              {viewPlan.provider} • {viewPlan.category} • {viewPlan.policyType}
            </p>
            <div className="ins-detail-grid">
              <div><span>Indicative Sum Assured</span><strong>{viewPlan.coverageLabel}</strong></div>
              <div><span>Indicative Annual Premium</span><strong>{viewPlan.premiumLabel}</strong></div>
              <div><span>Entry Age</span><strong>{viewPlan.entryAge}</strong></div>
              <div><span>Duration</span><strong>{viewPlan.policyDuration}</strong></div>
              <div><span>Payment Frequencies</span><strong>{viewPlan.paymentFrequency}</strong></div>
              <div><span>Waiting Period</span><strong>{viewPlan.waitingPeriod}</strong></div>
              <div><span>Room Rent / Capping</span><strong>{viewPlan.roomRentLimit}</strong></div>
              <div><span>Co-payment</span><strong>{viewPlan.copayment}</strong></div>
              <div><span>Pre-Existing Rules</span><strong>{viewPlan.preExistingCoverage}</strong></div>
              <div><span>Renewal Guarantee</span><strong>{viewPlan.renewalConditions}</strong></div>
            </div>
            <div className="ins-detail-notes">
              <strong>Key Benefits:</strong> {viewPlan.keyBenefits}
              <br />
              <strong>Additional Riders / Options:</strong> {viewPlan.additionalBenefits}
              <br />
              <strong>Major Exclusions:</strong> {viewPlan.majorExclusions}
            </div>
            <div className="ins-disclaimer-banner" style={{ marginTop: "12px", marginBottom: "4px" }}>
              <Info size={16} />
              <span>{viewPlan.claimSettlementNote}</span>
            </div>
            <div className="ins-modal-actions">
              <button type="button" className="ins-btn-cancel" onClick={() => setViewPlan(null)}>
                Close
              </button>
              <button
                type="button"
                className="ins-btn-sm"
                onClick={() => toggleComparePlan(viewPlan.id)}
              >
                <GitCompare size={14} />{" "}
                {compareIds.includes(viewPlan.id) ? "Remove from Compare" : "Add to Compare"}
              </button>
              <a
                href={viewPlan.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ins-btn-save"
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
