import React, { useState, useEffect, useMemo } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from "recharts";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Save,
  Sparkles,
  Calendar,
  Edit2,
  Trash2,
  X,
  Info
} from "lucide-react";
import { apiRequest } from "../utils/apiConfig";
import { useLanguage } from "../context/LanguageContext";
import "./BudgetPlanningPage.css";

export const BUDGET_CATEGORIES = [
  "Food",
  "Transportation",
  "Shopping",
  "Entertainment",
  "Bills and Utilities",
  "Healthcare",
  "Education",
  "Others"
];

const PIE_COLORS = [
  "#800020",
  "#2563eb",
  "#059669",
  "#d97706",
  "#7c3aed",
  "#db2777",
  "#0891b2",
  "#64748b"
];

export function normalizeBudgetCategory(rawCat) {
  const s = String(rawCat || "").trim().toLowerCase();
  if (!s) return "Others";
  if (s.includes("food") || s.includes("dining") || s.includes("grocer") || s.includes("restaurant")) return "Food";
  if (s.includes("transport") || s.includes("travel") || s.includes("fuel") || s.includes("cab") || s.includes("commute")) return "Transportation";
  if (s.includes("shop") || s.includes("cloth") || s.includes("amazon") || s.includes("flipkart")) return "Shopping";
  if (s.includes("entertain") || s.includes("movie") || s.includes("ott") || s.includes("game")) return "Entertainment";
  if (s.includes("bill") || s.includes("utilit") || s.includes("rent") || s.includes("electric") || s.includes("internet") || s.includes("water") || s.includes("recharge")) return "Bills and Utilities";
  if (s.includes("health") || s.includes("medic") || s.includes("hospital") || s.includes("pharma")) return "Healthcare";
  if (s.includes("educat") || s.includes("school") || s.includes("tuition") || s.includes("course") || s.includes("book")) return "Education";
  if (BUDGET_CATEGORIES.map((c) => c.toLowerCase()).includes(s)) {
    return BUDGET_CATEGORIES.find((c) => c.toLowerCase() === s);
  }
  return "Others";
}

function getCurrentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function getTxMonthKey(tx) {
  if (!tx?.date) return getCurrentMonthKey();
  const d = new Date(tx.date);
  if (Number.isNaN(d.getTime())) {
    const match = String(tx.date).match(/^(\d{4}-\d{2})/);
    return match ? match[1] : getCurrentMonthKey();
  }
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function buildDefaultLimits() {
  return BUDGET_CATEGORIES.reduce((acc, c) => {
    acc[c] = 0;
    return acc;
  }, {});
}

const formatINR = (val) => {
  const num = Number(val) || 0;
  const sign = num < 0 ? "-" : "";
  return `${sign}₹${Math.abs(Math.round(num)).toLocaleString("en-IN")}`;
};

const getAuthConfig = () => {
  const token = localStorage.getItem("token");
  if (!token) return {};
  return {
    headers: {
      "x-auth-token": token,
      Authorization: `Bearer ${token}`
    }
  };
};

export default function BudgetPlanningPage({
  transactions = [],
  profile = {},
  userEmail = "",
  onAddTransactionClick,
  onUpdateTransaction,
  onDeleteTransaction,
  onSyncBudgetAlerts
}) {
  const { t } = useLanguage();
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthKey);
  const [monthlyLimit, setMonthlyLimit] = useState("");
  const [categoryLimits, setCategoryLimits] = useState(buildDefaultLimits);
  const [isSavedBudget, setIsSavedBudget] = useState(false);
  const [loadingBudget, setLoadingBudget] = useState(false);
  const [savingBudget, setSavingBudget] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  // Transaction edit modal
  const [editingTx, setEditingTx] = useState(null);
  const [editTxForm, setEditTxForm] = useState({
    title: "",
    amount: "",
    type: "Expense",
    category: "Food",
    date: ""
  });

  // AI Advisor Budget Recommendations
  const [aiAdvice, setAiAdvice] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");

  // Load saved budget for selectedMonth from Firestore
  useEffect(() => {
    let mounted = true;
    const loadBudget = async () => {
      setLoadingBudget(true);
      setSaveMessage("");
      const token = localStorage.getItem("token");
      if (!token) {
        setMonthlyLimit("");
        setCategoryLimits(buildDefaultLimits());
        setIsSavedBudget(false);
        setLoadingBudget(false);
        return;
      }

      try {
        const res = await apiRequest(
          "get",
          `/api/budgets?month=${encodeURIComponent(selectedMonth)}`,
          null,
          getAuthConfig()
        );
        const budget = res.data?.budget;
        if (mounted && budget) {
          setMonthlyLimit(budget.monthlyLimit > 0 ? String(budget.monthlyLimit) : "");
          setCategoryLimits({
            ...buildDefaultLimits(),
            ...(budget.categoryLimits || {})
          });
          setIsSavedBudget(Boolean(budget.isSaved));
        }
      } catch (err) {
        console.error("Failed to fetch monthly budget:", err);
        if (mounted && userEmail) {
          try {
            const cached = JSON.parse(localStorage.getItem(`fintwin_budget_${userEmail}_${selectedMonth}`) || "null");
            if (cached) {
              setMonthlyLimit(cached.monthlyLimit > 0 ? String(cached.monthlyLimit) : "");
              setCategoryLimits({ ...buildDefaultLimits(), ...(cached.categoryLimits || {}) });
              setIsSavedBudget(true);
            }
          } catch {
            // ignore
          }
        }
      } finally {
        if (mounted) setLoadingBudget(false);
      }
    };

    loadBudget();
    return () => {
      mounted = false;
    };
  }, [selectedMonth, userEmail]);

  // Transactions belonging to selectedMonth
  const monthTransactions = useMemo(() => {
    return transactions
      .map((tx, idx) => ({ ...tx, _originalIndex: idx }))
      .filter((tx) => getTxMonthKey(tx) === selectedMonth);
  }, [transactions, selectedMonth]);

  // Compute Monthly Financial Overview from actual transactions
  const monthSummary = useMemo(() => {
    let income = 0;
    let expenses = 0;
    const categorySpent = buildDefaultLimits();

    monthTransactions.forEach((tx) => {
      const amount = parseFloat(String(tx.amount).replace(/[₹,]/g, "")) || 0;
      const typeNorm = String(tx.type || "").toLowerCase().trim();
      const catNorm = String(tx.category || "").toLowerCase().trim();

      if (typeNorm === "income" || catNorm === "income") {
        income += amount;
      } else {
        expenses += amount;
        const mappedCat = normalizeBudgetCategory(tx.category);
        categorySpent[mappedCat] = (categorySpent[mappedCat] || 0) + amount;
      }
    });

    const remainingBalance = income - expenses;
    const totalSavings = remainingBalance > 0 ? remainingBalance : 0;
    const savingsRate =
      income > 0 ? Number(((remainingBalance / income) * 100).toFixed(1)) : 0;

    return {
      income,
      expenses,
      remainingBalance,
      totalSavings,
      savingsRate,
      categorySpent
    };
  }, [monthTransactions]);

  // Per-category tracking table metrics
  const categoryTracking = useMemo(() => {
    return BUDGET_CATEGORIES.map((cat, idx) => {
      const allocated = Number(categoryLimits[cat]) || 0;
      const spent = Number(monthSummary.categorySpent[cat]) || 0;
      const remaining = allocated - spent;
      const pctUsed = allocated > 0 ? Number(((spent / allocated) * 100).toFixed(1)) : spent > 0 ? 100 : 0;
      const status =
        allocated > 0 && spent > allocated
          ? "exceeded"
          : allocated > 0 && pctUsed >= 80
          ? "warning"
          : "healthy";
      return {
        category: cat,
        color: PIE_COLORS[idx % PIE_COLORS.length],
        allocated,
        spent,
        remaining,
        pctUsed,
        status
      };
    });
  }, [categoryLimits, monthSummary.categorySpent]);

  const totalCategoryAllocated = useMemo(() => {
    return BUDGET_CATEGORIES.reduce((sum, cat) => sum + (Number(categoryLimits[cat]) || 0), 0);
  }, [categoryLimits]);

  const effectiveMonthlyBudget = useMemo(() => {
    const manual = Number(monthlyLimit) || 0;
    return manual > 0 ? manual : totalCategoryAllocated;
  }, [monthlyLimit, totalCategoryAllocated]);

  // Rule-based Budget Recommendations using real user data
  const deterministicRecommendations = useMemo(() => {
    const recs = [];
    if (monthSummary.income === 0 && monthSummary.expenses === 0) {
      recs.push({
        type: "info",
        text: `No transactions recorded for ${selectedMonth} yet. Add your income and expense entries to track real monthly budget performance.`
      });
      return recs;
    }

    categoryTracking.forEach((row) => {
      if (row.allocated > 0 && row.spent > row.allocated) {
        recs.push({
          type: "danger",
          text: `You have exceeded your ${row.category} budget by ${formatINR(row.spent - row.allocated)} (${row.pctUsed}% used).`
        });
      } else if (row.allocated > 0 && row.pctUsed >= 80) {
        recs.push({
          type: "warning",
          text: `You have spent ${row.pctUsed}% of your ${row.category} budget (${formatINR(row.remaining)} left).`
        });
      }
    });

    if (effectiveMonthlyBudget > 0) {
      const budgetRemaining = effectiveMonthlyBudget - monthSummary.expenses;
      if (budgetRemaining < 0) {
        recs.push({
          type: "danger",
          text: `Total monthly expenses (${formatINR(monthSummary.expenses)}) have crossed your overall monthly budget (${formatINR(effectiveMonthlyBudget)}) by ${formatINR(Math.abs(budgetRemaining))}.`
        });
      } else {
        recs.push({
          type: "success",
          text: `You have ${formatINR(budgetRemaining)} remaining in your ${selectedMonth} spending budget.`
        });
      }
    }

    if (monthSummary.remainingBalance < 0) {
      recs.push({
        type: "danger",
        text: `Expenses exceed income by ${formatINR(Math.abs(monthSummary.remainingBalance))} this month. Consider trimming discretionary categories.`
      });
    } else if (monthSummary.income > 0 && monthSummary.savingsRate < 20) {
      recs.push({
        type: "warning",
        text: `Your savings rate this month is ${monthSummary.savingsRate}%. Target at least 20% by reviewing top expense categories.`
      });
    } else if (monthSummary.income > 0) {
      recs.push({
        type: "success",
        text: `Strong monthly surplus of ${formatINR(monthSummary.remainingBalance)} (${monthSummary.savingsRate}% savings rate).`
      });
    }

    return recs;
  }, [categoryTracking, effectiveMonthlyBudget, monthSummary, selectedMonth]);

  // Sync Budget Alerts with Notifications engine whenever saved budgets hit thresholds
  useEffect(() => {
    if (!isSavedBudget || typeof onSyncBudgetAlerts !== "function") return;
    const alerts = [];
    categoryTracking.forEach((row) => {
      if (row.allocated <= 0) return;
      if (row.spent > row.allocated) {
        alerts.push({
          eventKey: `budget_exceeded_${selectedMonth}_${row.category}`,
          type: "warning",
          category: "Budget Alerts",
          status: "Over Budget",
          title: `${row.category} Budget Exceeded`,
          description: `You have spent ${formatINR(row.spent)} against your ${formatINR(row.allocated)} ${row.category} budget for ${selectedMonth}.`
        });
      } else if (row.pctUsed >= 80) {
        alerts.push({
          eventKey: `budget_80pct_${selectedMonth}_${row.category}`,
          type: "warning",
          category: "Budget Alerts",
          status: `${Math.round(row.pctUsed)}% Used`,
          title: `${row.category} Budget Alert`,
          description: `You have used ${row.pctUsed}% of your ${selectedMonth} ${row.category} budget (${formatINR(row.remaining)} remaining).`
        });
      }
    });

    if (effectiveMonthlyBudget > 0 && monthSummary.expenses > 0) {
      const budgetRem = effectiveMonthlyBudget - monthSummary.expenses;
      if (budgetRem > 0 && budgetRem <= effectiveMonthlyBudget * 0.25) {
        alerts.push({
          eventKey: `savings_rem_${selectedMonth}`,
          type: "reminder",
          category: "Budget Alerts",
          status: "Budget Buffer",
          title: "Monthly Budget Remainder",
          description: `You have ${formatINR(budgetRem)} remaining in your ${selectedMonth} monthly budget.`
        });
      }
    }

    if (alerts.length > 0) {
      onSyncBudgetAlerts(alerts);
    }
  }, [isSavedBudget, categoryTracking, effectiveMonthlyBudget, monthSummary.expenses, selectedMonth, onSyncBudgetAlerts]);

  // Multi-month charts built exclusively from actual transactions
  const monthlyTrendsData = useMemo(() => {
    const map = {};
    transactions.forEach((tx) => {
      const m = getTxMonthKey(tx);
      if (!map[m]) map[m] = { month: m, Income: 0, Expenses: 0 };
      const amt = parseFloat(String(tx.amount).replace(/[₹,]/g, "")) || 0;
      const typeNorm = String(tx.type || "").toLowerCase().trim();
      const catNorm = String(tx.category || "").toLowerCase().trim();
      if (typeNorm === "income" || catNorm === "income") {
        map[m].Income += amt;
      } else {
        map[m].Expenses += amt;
      }
    });

    if (!map[selectedMonth]) {
      map[selectedMonth] = {
        month: selectedMonth,
        Income: monthSummary.income,
        Expenses: monthSummary.expenses
      };
    }

    return Object.values(map)
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-6);
  }, [transactions, selectedMonth, monthSummary]);

  const categoryPieData = useMemo(() => {
    const nonZero = categoryTracking
      .filter((c) => c.spent > 0)
      .map((c) => ({ name: c.category, value: c.spent, color: c.color }));
    return nonZero;
  }, [categoryTracking]);

  const budgetVsActualData = useMemo(() => {
    return categoryTracking.map((c) => ({
      category: c.category.replace("Bills and Utilities", "Bills").replace("Transportation", "Transport"),
      Budget: c.allocated,
      Actual: c.spent
    }));
  }, [categoryTracking]);

  const handleSaveBudget = async (e) => {
    e.preventDefault();
    setSavingBudget(true);
    setSaveMessage("");
    try {
      const computedMonthly = Number(monthlyLimit) > 0 ? Number(monthlyLimit) : totalCategoryAllocated;
      await apiRequest(
        "put",
        `/api/budgets/${encodeURIComponent(selectedMonth)}`,
        {
          monthlyLimit: computedMonthly,
          categoryLimits
        },
        getAuthConfig()
      );
      if (userEmail) {
        try {
          localStorage.setItem(
            `fintwin_budget_${userEmail}_${selectedMonth}`,
            JSON.stringify({ monthlyLimit: computedMonthly, categoryLimits })
          );
        } catch {
          // ignore
        }
      }
      setMonthlyLimit(computedMonthly > 0 ? String(computedMonthly) : "");
      setIsSavedBudget(true);
      setSaveMessage(`Budget for ${selectedMonth} saved cleanly.`);
    } catch (err) {
      console.error("Save budget failed:", err);
      if (userEmail) {
        try {
          localStorage.setItem(
            `fintwin_budget_${userEmail}_${selectedMonth}`,
            JSON.stringify({
              monthlyLimit: Number(monthlyLimit) > 0 ? Number(monthlyLimit) : totalCategoryAllocated,
              categoryLimits
            })
          );
        } catch {
          // ignore
        }
      }
      const status = err.response?.status;
      setSaveMessage(
        status === 401
          ? `Session expired (401) — saved locally for ${selectedMonth}. Please sign in again to sync to cloud.`
          : err.response?.data?.msg || `Saved locally for ${selectedMonth} (cloud sync unavailable).`
      );
    } finally {
      setSavingBudget(false);
    }
  };

  const handleOpenEditTx = (tx) => {
    setEditingTx(tx);
    setEditTxForm({
      title: tx.title || tx.description || "",
      amount: tx.amount ?? "",
      type: tx.type || "Expense",
      category: normalizeBudgetCategory(tx.category),
      date: tx.date || new Date().toISOString().split("T")[0]
    });
  };

  const handleEditTxSubmit = (e) => {
    e.preventDefault();
    if (!editingTx || typeof onUpdateTransaction !== "function") return;
    const updated = {
      ...editingTx,
      title: editTxForm.title.trim() || editingTx.title || "Transaction",
      description: editTxForm.title.trim() || editingTx.description || "Transaction",
      amount: Number(editTxForm.amount) || 0,
      type: editTxForm.type,
      category: editTxForm.type === "Income" ? "Salary" : editTxForm.category,
      date: editTxForm.date
    };
    delete updated._originalIndex;
    onUpdateTransaction(editingTx._originalIndex, updated);
    setEditingTx(null);
  };

  const handleAskAiBudget = async () => {
    setAiLoading(true);
    setAiError("");
    setAiAdvice("");

    const catBreakdown = categoryTracking
      .filter((c) => c.allocated > 0 || c.spent > 0)
      .map((c) => `${c.category}: Allocated ₹${c.allocated}, Spent ₹${c.spent} (${c.pctUsed}%)`)
      .join("; ");

    const prompt = `Analyze my monthly household budget for ${selectedMonth} and give actionable cash-flow and expense optimization steps ONLY (do not compute stock returns or investment interest rates).
Monthly Income: ₹${monthSummary.income}
Total Expenses: ₹${monthSummary.expenses}
Remaining Balance: ₹${monthSummary.remainingBalance}
Savings Rate: ${monthSummary.savingsRate}%
Monthly Budget Limit: ₹${effectiveMonthlyBudget}
Category Breakdown: ${catBreakdown || "No category spending recorded yet."}`;

    try {
      const res = await apiRequest(
        "post",
        "/api/chat",
        {
          message: prompt,
          userId: userEmail || "guest",
          userProfile: profile
        },
        getAuthConfig()
      );
      setAiAdvice(res.data?.reply || "No recommendations generated.");
    } catch (err) {
      console.error("AI Budget Advisor error:", err);
      setAiError("Unable to reach FinTwin AI Advisor right now.");
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="budget-page-container">
      {/* HEADER */}
      <div className="bp-header">
        <div>
          <h2>{t("budget_title", "Smart Budget Planning")}</h2>
          <p>
            {t(
              "budget_subtitle",
              "Plan monthly category spending limits, track real transaction expenses, monitor savings rate, and get personalized cash-flow insights."
            )}
          </p>
        </div>

        <div className="bp-header-actions">
          <div className="bp-month-picker">
            <Calendar size={16} />
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="Select Budget Month"
            />
          </div>
          {typeof onAddTransactionClick === "function" && (
            <button type="button" className="bp-primary-btn" onClick={onAddTransactionClick}>
              <Plus size={17} /> Add Transaction
            </button>
          )}
        </div>
      </div>

      {/* A. MONTHLY FINANCIAL OVERVIEW */}
      <div className="bp-overview-grid">
        <div className="bp-kpi-card">
          <div className="bp-kpi-top">
            <span>Monthly Income</span>
            <TrendingUp size={18} className="bp-icon-green" />
          </div>
          <h3 className="text-green">{formatINR(monthSummary.income)}</h3>
          <small>{selectedMonth} Recorded Inflow</small>
        </div>

        <div className="bp-kpi-card">
          <div className="bp-kpi-top">
            <span>Total Monthly Expenses</span>
            <TrendingDown size={18} className="bp-icon-red" />
          </div>
          <h3 className="text-red">{formatINR(monthSummary.expenses)}</h3>
          <small>
            {effectiveMonthlyBudget > 0
              ? `${Math.min(999, Math.round((monthSummary.expenses / effectiveMonthlyBudget) * 100))}% of ${formatINR(effectiveMonthlyBudget)} budget`
              : `${monthTransactions.length} month transactions`}
          </small>
        </div>

        <div className="bp-kpi-card highlight">
          <div className="bp-kpi-top">
            <span>Remaining Balance</span>
            <Wallet size={18} className="bp-icon-maroon" />
          </div>
          <h3 className={monthSummary.remainingBalance >= 0 ? "" : "text-red"}>
            {formatINR(monthSummary.remainingBalance)}
          </h3>
          <small>
            {monthSummary.remainingBalance < 0
              ? "Deficit (Expenses exceed Income)"
              : "Total Income - Total Expenses"}
          </small>
        </div>

        <div className="bp-kpi-card">
          <div className="bp-kpi-top">
            <span>Total Savings & Rate</span>
            <PiggyBank size={18} className="bp-icon-blue" />
          </div>
          <h3>
            {formatINR(monthSummary.totalSavings)}{" "}
            <span className="bp-rate-pill">{monthSummary.savingsRate}%</span>
          </h3>
          <small>
            {monthSummary.income === 0
              ? "Zero income recorded for month"
              : monthSummary.remainingBalance < 0
              ? "Negative monthly savings rate"
              : "(Remaining Balance / Income) × 100"}
          </small>
        </div>
      </div>

      {/* B & C: SETUP BUDGET + CATEGORY EXPENSE TRACKING */}
      <div className="bp-two-col">
        {/* MONTHLY BUDGET SETUP FORM */}
        <section className="bp-panel">
          <div className="bp-panel-head">
            <div>
              <h4>Monthly Budget Setup ({selectedMonth})</h4>
              <p>Set overall and category spending caps stored to your FinTwin account.</p>
            </div>
            {loadingBudget && <span className="bp-loading-chip">Loading...</span>}
          </div>

          <form onSubmit={handleSaveBudget} className="bp-setup-form">
            <div className="bp-total-limit-row">
              <label>Overall Monthly Budget Limit (₹)</label>
              <input
                type="number"
                min="0"
                placeholder={`Auto sum: ${totalCategoryAllocated}`}
                value={monthlyLimit}
                onChange={(e) => setMonthlyLimit(e.target.value)}
              />
            </div>

            <div className="bp-cat-limits-grid">
              {BUDGET_CATEGORIES.map((cat) => (
                <div key={cat} className="bp-cat-input-item">
                  <label>{cat}</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={categoryLimits[cat] === 0 ? "" : categoryLimits[cat]}
                    onChange={(e) =>
                      setCategoryLimits((prev) => ({
                        ...prev,
                        [cat]: e.target.value === "" ? 0 : Math.max(0, Number(e.target.value))
                      }))
                    }
                  />
                </div>
              ))}
            </div>

            <div className="bp-setup-footer">
              <span className="bp-sum-note">
                Sum of category limits: <strong>{formatINR(totalCategoryAllocated)}</strong>
              </span>
              <button type="submit" className="bp-primary-btn" disabled={savingBudget}>
                <Save size={15} /> {savingBudget ? "Saving..." : "Save Monthly Budget"}
              </button>
            </div>

            {saveMessage && (
              <div className="bp-save-feedback">
                <CheckCircle2 size={15} /> {saveMessage}
              </div>
            )}
          </form>
        </section>

        {/* E. AI BUDGET RECOMMENDATIONS */}
        <section className="bp-panel">
          <div className="bp-panel-head">
            <div>
              <h4>Budget Insights & AI Recommendations</h4>
              <p>Calculated directly from your {selectedMonth} income, expenses, and category caps.</p>
            </div>
            <button
              type="button"
              className="bp-ai-btn"
              onClick={handleAskAiBudget}
              disabled={aiLoading}
            >
              <Sparkles size={15} /> {aiLoading ? "Analyzing..." : "Ask AI Advisor"}
            </button>
          </div>

          <div className="bp-insights-list">
            {deterministicRecommendations.map((rec, idx) => (
              <div key={idx} className={`bp-insight-item ${rec.type}`}>
                {rec.type === "danger" || rec.type === "warning" ? (
                  <AlertTriangle size={16} />
                ) : rec.type === "success" ? (
                  <CheckCircle2 size={16} />
                ) : (
                  <Info size={16} />
                )}
                <span>{rec.text}</span>
              </div>
            ))}
          </div>

          {aiError && <div className="bp-ai-error">{aiError}</div>}
          {aiAdvice && (
            <div className="bp-ai-box">
              <div className="bp-ai-box-head">
                <Sparkles size={14} /> FinTwin AI Budget Recommendation
              </div>
              <pre>{aiAdvice}</pre>
            </div>
          )}
        </section>
      </div>

      {/* C. CATEGORY EXPENSE TRACKING TABLE */}
      <section className="bp-panel">
        <div className="bp-panel-head">
          <div>
            <h4>Category-Wise Budget vs Actual Expense Tracking</h4>
            <p>Updates automatically whenever transactions in {selectedMonth} are added, edited, or deleted.</p>
          </div>
        </div>

        <div className="bp-table-wrap">
          <table className="bp-table">
            <thead>
              <tr>
                <th>Category</th>
                <th>Allocated Budget</th>
                <th>Actual Spending</th>
                <th>Remaining Budget</th>
                <th>Usage</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {categoryTracking.map((row) => (
                <tr key={row.category}>
                  <td>
                    <span className="bp-cat-dot" style={{ backgroundColor: row.color }} />
                    <strong>{row.category}</strong>
                  </td>
                  <td>{formatINR(row.allocated)}</td>
                  <td>{formatINR(row.spent)}</td>
                  <td className={row.remaining < 0 ? "text-red" : "text-green"}>
                    {formatINR(row.remaining)}
                  </td>
                  <td style={{ minWidth: "160px" }}>
                    <div className="bp-progress-row">
                      <div className="bp-progress-track">
                        <div
                          className={`bp-progress-fill ${row.status}`}
                          style={{ width: `${Math.min(100, row.pctUsed)}%` }}
                        />
                      </div>
                      <span>{row.pctUsed}%</span>
                    </div>
                  </td>
                  <td>
                    {row.status === "exceeded" ? (
                      <span className="bp-status-pill danger">Over Limit</span>
                    ) : row.status === "warning" ? (
                      <span className="bp-status-pill warning">Near Limit (80%+)</span>
                    ) : (
                      <span className="bp-status-pill healthy">On Track</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* D. SPENDING ANALYSIS CHARTS */}
      <div className="bp-charts-grid">
        <section className="bp-panel">
          <div className="bp-panel-head">
            <div>
              <h4>Income vs Expense Analysis</h4>
              <p>Actual recorded cash inflows and outflows across recent months</p>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={monthlyTrendsData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" fontSize={12} />
              <YAxis fontSize={12} />
              <Tooltip formatter={(v) => formatINR(v)} />
              <Legend />
              <Bar dataKey="Income" fill="#10b981" radius={[6, 6, 0, 0]} />
              <Bar dataKey="Expenses" fill="#800020" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </section>

        <section className="bp-panel">
          <div className="bp-panel-head">
            <div>
              <h4>Category-Wise Expense Breakdown</h4>
              <p>Distribution of actual expenses for {selectedMonth}</p>
            </div>
          </div>
          {categoryPieData.length === 0 ? (
            <div className="bp-chart-empty">No expense transactions recorded for {selectedMonth}.</div>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie
                  data={categoryPieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={84}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {categoryPieData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => formatINR(v)} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </section>

        <section className="bp-panel">
          <div className="bp-panel-head">
            <div>
              <h4>Budget vs Actual Spending</h4>
              <p>Category cap comparison for {selectedMonth}</p>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={budgetVsActualData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="category" fontSize={11} />
              <YAxis fontSize={12} />
              <Tooltip formatter={(v) => formatINR(v)} />
              <Legend />
              <Bar dataKey="Budget" fill="#2563eb" radius={[6, 6, 0, 0]} />
              <Bar dataKey="Actual" fill="#d97706" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </section>

        <section className="bp-panel">
          <div className="bp-panel-head">
            <div>
              <h4>Monthly Spending Trends</h4>
              <p>Month-over-month expense trajectory</p>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={monthlyTrendsData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" fontSize={12} />
              <YAxis fontSize={12} />
              <Tooltip formatter={(v) => formatINR(v)} />
              <Area
                type="monotone"
                dataKey="Expenses"
                stroke="#800020"
                fill="#800020"
                fillOpacity={0.14}
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </section>
      </div>

      {/* MONTH TRANSACTIONS SYNC LEDGER (EDIT / DELETE RECALCULATES BUDGET) */}
      <section className="bp-panel">
        <div className="bp-panel-head">
          <div>
            <h4>Transactions in {selectedMonth} ({monthTransactions.length})</h4>
            <p>Edit or delete any record here and category totals recalculate instantly.</p>
          </div>
        </div>
        {monthTransactions.length === 0 ? (
          <div className="bp-chart-empty">
            No transactions recorded for {selectedMonth}. Use "+ Add Transaction" to start tracking.
          </div>
        ) : (
          <div className="bp-table-wrap">
            <table className="bp-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Title</th>
                  <th>Budget Category</th>
                  <th>Type</th>
                  <th style={{ textAlign: "right" }}>Amount</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {monthTransactions.map((tx) => {
                  const isInc = String(tx.type || "").toLowerCase() === "income";
                  return (
                    <tr key={tx._originalIndex}>
                      <td>{tx.date ? new Date(tx.date).toLocaleDateString("en-IN") : "—"}</td>
                      <td>{tx.title || tx.description}</td>
                      <td>{isInc ? "Income" : normalizeBudgetCategory(tx.category)}</td>
                      <td>
                        <span className={`bp-status-pill ${isInc ? "healthy" : "danger"}`}>
                          {isInc ? "Income" : "Expense"}
                        </span>
                      </td>
                      <td style={{ textAlign: "right" }} className={isInc ? "text-green" : "text-red"}>
                        {isInc ? "+" : "-"}
                        {formatINR(tx.amount)}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div className="bp-tx-actions">
                          {typeof onUpdateTransaction === "function" && (
                            <button
                              type="button"
                              className="bp-icon-btn"
                              onClick={() => handleOpenEditTx(tx)}
                              title="Edit Transaction"
                            >
                              <Edit2 size={14} />
                            </button>
                          )}
                          {typeof onDeleteTransaction === "function" && (
                            <button
                              type="button"
                              className="bp-icon-btn danger"
                              onClick={() => {
                                if (window.confirm("Delete this transaction? Your monthly budget will recalculate.")) {
                                  onDeleteTransaction(tx._originalIndex);
                                }
                              }}
                              title="Delete Transaction"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* EDIT TRANSACTION MODAL */}
      {editingTx && (
        <div className="bp-modal-backdrop" onClick={() => setEditingTx(null)}>
          <div className="bp-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="bp-modal-head">
              <h3>Edit Transaction</h3>
              <button type="button" onClick={() => setEditingTx(null)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleEditTxSubmit}>
              <div className="bp-form-group">
                <label>Title</label>
                <input
                  type="text"
                  value={editTxForm.title}
                  onChange={(e) => setEditTxForm({ ...editTxForm, title: e.target.value })}
                  required
                />
              </div>
              <div className="bp-form-group">
                <label>Type</label>
                <select
                  value={editTxForm.type}
                  onChange={(e) => setEditTxForm({ ...editTxForm, type: e.target.value })}
                >
                  <option value="Income">Income</option>
                  <option value="Expense">Expense</option>
                </select>
              </div>
              <div className="bp-form-group">
                <label>Amount (₹)</label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={editTxForm.amount}
                  onChange={(e) => setEditTxForm({ ...editTxForm, amount: e.target.value })}
                  required
                />
              </div>
              {editTxForm.type !== "Income" && (
                <div className="bp-form-group">
                  <label>Category</label>
                  <select
                    value={editTxForm.category}
                    onChange={(e) => setEditTxForm({ ...editTxForm, category: e.target.value })}
                  >
                    {BUDGET_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="bp-form-group">
                <label>Date</label>
                <input
                  type="date"
                  value={editTxForm.date}
                  onChange={(e) => setEditTxForm({ ...editTxForm, date: e.target.value })}
                />
              </div>
              <div className="bp-modal-actions">
                <button type="button" className="bp-btn-cancel" onClick={() => setEditingTx(null)}>
                  Cancel
                </button>
                <button type="submit" className="bp-primary-btn">
                  Update Transaction
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
