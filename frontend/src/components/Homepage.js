/* eslint-disable no-unused-vars */
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, PieChart, Pie, Cell } from "recharts";
import {
  LayoutDashboard,
  MessageSquareCode,
  Landmark,
  Building2,
  Plus,
  Calendar,
  Compass,
  User,
  Briefcase,
  BriefcaseBusiness,
  MapPin,
  CalendarDays,
  Target,
  LogOut,
  FileText,
  TrendingUp,
  ShieldCheck,
  Settings,
  Bell,
  X,
  AlertTriangle,
  CheckCircle2,
  Clock,
  HeartPulse,
  ArrowRight,
  Globe,
  Mail,
  Phone,
  BarChart3,
  Wallet,
  Trash2
} from "lucide-react";
import "./Homepage.css";
import { apiRequest } from "../utils/apiConfig";
import AddTransactionModal from "./AddTransactionModal";
import Assets from "./assets";
import AIAdvisor from "./AIAdvisor";
import StocksPage from "./StocksPage";
import LoansPage from "./LoansPage";
import InvestmentsPage from "./InvestmentsPage";
import InsurancePage from "./InsurancePage";
import BudgetPlanningPage from "./BudgetPlanningPage";
import SchemesPage from "./SchemesPage";
import GoalsPage from "./GoalsPage";
import DocumentsPage from "./DocumentsPage";
import NotificationsPage, { INITIAL_DEMO_NOTIFICATIONS } from "./NotificationsPage";
import SettingsPage from "./SettingsPage";
import { useLanguage } from "../context/LanguageContext";

function Homepage() {
  const navigate = useNavigate();
  const { t, language, setLanguage, supportedLanguages } = useLanguage();
  const [showToast, setShowToast] = useState(true);
  const [isTransactionOpen, setIsTransactionOpen] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState("all");
  const [activeSection, setActiveSection] = useState("dashboard");
  const [transactions, setTransactions] = useState([]);
  const [insurancePolicies, setInsurancePolicies] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [demoNotifications, setDemoNotifications] = useState(() => {
    try {
      const saved = localStorage.getItem("fintwin_demo_notifications");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return INITIAL_DEMO_NOTIFICATIONS;
  });
  const [unreadCount, setUnreadCount] = useState(0);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);

  const combinedNotifications = [...notifications, ...demoNotifications].sort(
    (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
  );
  const combinedUnreadCount = combinedNotifications.filter((n) => !n.read).length;

  useEffect(() => {
    try {
      localStorage.setItem("fintwin_demo_notifications", JSON.stringify(demoNotifications));
    } catch {
      // ignore
    }
  }, [demoNotifications]);

  const readStoredList = (key) => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const [dashboardLoans, setDashboardLoans] = useState(() => readStoredList("fintwin_user_loans"));
  const [dashboardInvestments, setDashboardInvestments] = useState(() => readStoredList("fintwin_investments"));
  const [dashboardGoals, setDashboardGoals] = useState(() => readStoredList("fintwin_goals"));

  const [userData, setUserData] = useState({
    name: "",
    email: ""
  });

  const [metrics, setMetrics] = useState({
    balance: 0,
    income: 0,
    expenses: 0,
    savingsRate: 0
  });

  const [profileSnapshot, setProfileSnapshot] = useState({
    age: "",
    phone: "",
    occupation: "",
    employmentType: "",
    city: "",
    dependents: "",
    monthlyIncome: "₹0",
    monthlyExpenses: "₹0",
    riskAppetite: "",
    investmentHorizon: "",
    financialGoal: ""
  });

  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [editProfileForm, setEditProfileForm] = useState({
    name: "",
    age: "",
    phone: "",
    occupation: "",
    employmentType: "Salaried",
    city: "",
    dependents: "",
    monthlyIncome: "",
    monthlyExpenses: "",
    riskAppetite: "Moderate",
    investmentHorizon: "",
    financialGoal: ""
  });

  const handleOpenEditProfile = () => {
    const rawIncome = String(profileSnapshot.monthlyIncome || "").replace(/[^\d.]/g, "");
    const rawExpenses = String(profileSnapshot.monthlyExpenses || "").replace(/[^\d.]/g, "");
    const rawHorizon = String(profileSnapshot.investmentHorizon || "").replace(/[^\d.]/g, "");

    setEditProfileForm({
      name: userData.name || localStorage.getItem("userName") || "",
      age: profileSnapshot.age === "Not Specified" ? "" : (profileSnapshot.age || ""),
      phone: profileSnapshot.phone === "Not Provided" ? "" : (profileSnapshot.phone || ""),
      occupation: profileSnapshot.occupation === "Not Specified" ? "" : (profileSnapshot.occupation || ""),
      employmentType: profileSnapshot.employmentType === "Not Specified" ? "Salaried" : (profileSnapshot.employmentType || "Salaried"),
      city: profileSnapshot.city === "Not Specified" ? "" : (profileSnapshot.city || ""),
      dependents: profileSnapshot.dependents === "0" ? "" : (profileSnapshot.dependents || ""),
      monthlyIncome: rawIncome === "0" ? "" : rawIncome,
      monthlyExpenses: rawExpenses === "0" ? "" : rawExpenses,
      riskAppetite: profileSnapshot.riskAppetite === "Not Evaluated" ? "Moderate" : (profileSnapshot.riskAppetite || "Moderate"),
      investmentHorizon: rawHorizon || "",
      financialGoal: profileSnapshot.financialGoal || ""
    });
    setIsEditProfileOpen(true);
  };

  const handleSaveEditProfile = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem("token");
    const userEmail = (localStorage.getItem("userEmail") || "user").toLowerCase().trim();

    const cleanIncome = parseFloat(String(editProfileForm.monthlyIncome).replace(/[^\d.]/g, "")) || 0;
    const cleanExpenses = parseFloat(String(editProfileForm.monthlyExpenses).replace(/[^\d.]/g, "")) || 0;
    const cleanHorizon = editProfileForm.investmentHorizon ? `${editProfileForm.investmentHorizon} Years` : "Not Set";

    const payload = {
      name: editProfileForm.name,
      age: editProfileForm.age,
      phone: editProfileForm.phone,
      occupation: editProfileForm.occupation,
      employmentType: editProfileForm.employmentType,
      city: editProfileForm.city,
      dependents: editProfileForm.dependents,
      monthlyIncome: cleanIncome,
      monthlyExpenses: cleanExpenses,
      riskTolerance: editProfileForm.riskAppetite,
      investmentTimeline: editProfileForm.investmentHorizon,
      financialGoals: editProfileForm.financialGoal,
      profileCompleted: true
    };

    const reqConfig = {
      headers: {
        "x-auth-token": token,
        "Authorization": `Bearer ${token}`
      }
    };

    try {
      try {
        await apiRequest("put", "/api/profile", payload, reqConfig);
      } catch (localErr) {
        await apiRequest("post", "/api/profile", payload, reqConfig);
      }

      localStorage.setItem("userName", editProfileForm.name);
      localStorage.setItem(`${userEmail}_name`, editProfileForm.name);
      localStorage.setItem(`${userEmail}_age`, editProfileForm.age);
      localStorage.setItem(`${userEmail}_phone`, editProfileForm.phone);
      localStorage.setItem(`${userEmail}_occupation`, editProfileForm.occupation);
      localStorage.setItem(`${userEmail}_employmentType`, editProfileForm.employmentType);
      localStorage.setItem(`${userEmail}_city`, editProfileForm.city);
      localStorage.setItem(`${userEmail}_dependents`, editProfileForm.dependents);
      localStorage.setItem(`${userEmail}_totalIncome`, cleanIncome);
      localStorage.setItem(`${userEmail}_totalExpenses`, cleanExpenses);
      localStorage.setItem(`${userEmail}_riskTolerance`, editProfileForm.riskAppetite);
      localStorage.setItem(`${userEmail}_investmentHorizon`, editProfileForm.investmentHorizon);
      localStorage.setItem(`${userEmail}_financialGoal`, editProfileForm.financialGoal);

      setUserData(prev => ({ ...prev, name: editProfileForm.name }));
      setProfileSnapshot({
        age: editProfileForm.age || "Not Specified",
        phone: editProfileForm.phone || "Not Provided",
        occupation: editProfileForm.occupation || "Not Specified",
        employmentType: editProfileForm.employmentType || "Not Specified",
        city: editProfileForm.city || "Not Specified",
        dependents: editProfileForm.dependents || "0",
        monthlyIncome: cleanIncome > 0 ? `₹${cleanIncome.toLocaleString("en-IN")}` : "₹0",
        monthlyExpenses: cleanExpenses > 0 ? `₹${cleanExpenses.toLocaleString("en-IN")}` : "₹0",
        riskAppetite: editProfileForm.riskAppetite,
        investmentHorizon: cleanHorizon,
        financialGoal: editProfileForm.financialGoal || ""
      });

      setIsEditProfileOpen(false);
      alert("Profile updated successfully!");
    } catch (err) {
      alert("Error updating profile. Please try again.");
    }
  };



  // FIX 1: Fetch profile values directly from MongoDB via GET API
  useEffect(() => {
    const loadUserAndProfile = async () => {
      const token = localStorage.getItem("token");
      const storedName = localStorage.getItem("userName") || "";
      const storedEmail = localStorage.getItem("userEmail") || "";

      if (!token) {
        navigate("/signin", { replace: true });
        return;
      }

      setUserData({
        name: storedName,
        email: storedEmail
      });

      try {
        const config = {
          headers: {
            "x-auth-token": token,
            "Authorization": `Bearer ${token}`
          }
        };

        const res = await apiRequest("get", "/api/profile", null, config);

        if (res.data && Object.keys(res.data).length > 0) {
          // Restore saved language preference for existing user without resetting preferences
          const savedLang = res.data.preferredLanguage || res.data.language;
          if (savedLang) {
            setLanguage(savedLang);
            if (storedEmail) {
              localStorage.setItem(`${storedEmail.toLowerCase().trim()}_language`, savedLang);
              localStorage.setItem(`${storedEmail.toLowerCase().trim()}_languageSelected`, "true");
            }
          }

          // Direct sync database fields matching your MongoDB Compass keys
          setProfileSnapshot({
            age: res.data.age || "Not Specified",
            phone: res.data.phone || "Not Provided",
            occupation: res.data.occupation || "Not Specified",
            employmentType: res.data.employmentType || "Not Specified",
            city: res.data.city || "Not Specified",
            dependents: res.data.dependents || "0",
            monthlyIncome: res.data.monthlyIncome ? `₹${Number(res.data.monthlyIncome).toLocaleString("en-IN")}` : "₹0",
            monthlyExpenses: res.data.monthlyExpenses ? `₹${Number(res.data.monthlyExpenses).toLocaleString("en-IN")}` : "₹0",
            riskAppetite: res.data.riskTolerance || "Not Evaluated",
            investmentHorizon: res.data.investmentTimeline ? `${String(res.data.investmentTimeline).replace(/[\s]*Years/gi, "")} Years` : "Not Set",
            financialGoal: res.data.financialGoals || "",
            preferredLanguage: savedLang || language,
            assets: Array.isArray(res.data.assets) ? res.data.assets : []
          });

          // Sync calculation metrics state block values
          setMetrics(prev => ({
            ...prev,
            income: parseFloat(res.data.monthlyIncome) || 0,
            expenses: parseFloat(res.data.monthlyExpenses) || 0,
            balance: (parseFloat(res.data.monthlyIncome) || 0) - (parseFloat(res.data.monthlyExpenses) || 0)
          }));
        } else {
          navigate("/profile", { replace: true });
        }
      } catch (err) {
        console.log("Error querying database fields from server endpoint controller");
      }

      // Load Insurance Policies & Sync Persistent Notifications from Firestore
      try {
        const authConfig = {
          headers: {
            "x-auth-token": token,
            "Authorization": `Bearer ${token}`
          }
        };
        const insRes = await apiRequest("get", "/api/insurance", null, authConfig).catch(() => null);
        if (insRes?.data?.policies) {
          setInsurancePolicies(insRes.data.policies);
        }
        const invRes = await apiRequest("get", "/api/investments", null, authConfig).catch(() => null);
        let invList = readStoredList("fintwin_investments");
        if (Array.isArray(invRes?.data?.investments)) {
          invList = invRes.data.investments;
          setDashboardInvestments(invList);
          try {
            localStorage.setItem("fintwin_investments", JSON.stringify(invList));
          } catch {
            // ignore
          }
        }
        const loansList = readStoredList("fintwin_user_loans");
        const goalsList = readStoredList("fintwin_goals");
        const notifRes = await apiRequest(
          "post",
          "/api/notifications/sync",
          { loans: loansList, investments: invList, goals: goalsList },
          authConfig
        ).catch(() => null);
        if (notifRes?.data) {
          setNotifications(notifRes.data.notifications || []);
          setUnreadCount(notifRes.data.unreadCount || 0);
        }
      } catch (e) {
        console.log("Error syncing insurance/notifications");
      }
    };

    loadUserAndProfile();
    const timer = setTimeout(() => setShowToast(false), 3000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate]);

  // Refresh Dashboard summaries & notifications when switching back to Dashboard
  useEffect(() => {
    if (activeSection !== "dashboard") return;
    const loansList = readStoredList("fintwin_user_loans");
    const invList = readStoredList("fintwin_investments");
    const goalsList = readStoredList("fintwin_goals");
    setDashboardLoans(loansList);
    setDashboardInvestments(invList);
    setDashboardGoals(goalsList);

    const token = localStorage.getItem("token");
    if (token) {
      apiRequest(
        "post",
        "/api/notifications/sync",
        { loans: loansList, investments: invList, goals: goalsList },
        {
          headers: {
            "x-auth-token": token,
            "Authorization": `Bearer ${token}`
          }
        }
      )
        .then((res) => {
          if (res?.data) {
            setNotifications(res.data.notifications || []);
            setUnreadCount(res.data.unreadCount || 0);
          }
        })
        .catch(() => {});
    }
  }, [activeSection]);

  const ALLOWED_SECTIONS = new Set([
    "dashboard",
    "advisor",
    "stocks",
    "loans",
    "investments",
    "insurance",
    "budget",
    "schemes",
    "goals",
    "assets",
    "documents",
    "notifications",
    "settings",
    "profile"
  ]);

  const markSingleNotificationReadState = async (notif) => {
    if (!notif || notif.read) return;
    if (notif.isDemo) {
      setDemoNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n))
      );
      return;
    }

    const token = localStorage.getItem("token");
    setNotifications((prev) =>
      prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
    if (token) {
      apiRequest("put", `/api/notifications/${notif.id}/read`, null, {
        headers: {
          "x-auth-token": token,
          Authorization: `Bearer ${token}`
        }
      }).catch(() => {});
    }
  };

  const handleNotificationClick = async (notif) => {
    await markSingleNotificationReadState(notif);
    setIsNotificationOpen(false);
    if (notif.targetSection && ALLOWED_SECTIONS.has(notif.targetSection)) {
      setActiveSection(notif.targetSection);
      if (notif.targetSection === "dashboard" && notif.targetAnchor) {
        setTimeout(() => {
          document
            .getElementById(notif.targetAnchor)
            ?.scrollIntoView({ behavior: "smooth" });
        }, 120);
      }
    } else {
      setActiveSection("notifications");
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    const token = localStorage.getItem("token");
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setDemoNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
    if (token) {
      apiRequest("put", "/api/notifications/read-all", null, {
        headers: {
          "x-auth-token": token,
          "Authorization": `Bearer ${token}`
        }
      }).catch(() => {});
    }
  };

  const handleDeleteNotification = async (notif) => {
    if (!notif) return;
    if (notif.isDemo) {
      setDemoNotifications((prev) => prev.filter((n) => n.id !== notif.id));
      return;
    }
    const token = localStorage.getItem("token");
    setNotifications((prev) => prev.filter((n) => n.id !== notif.id));
    if (token) {
      apiRequest("delete", `/api/notifications/${notif.id}`, null, {
        headers: {
          "x-auth-token": token,
          Authorization: `Bearer ${token}`
        }
      }).catch(() => {});
    }
  };

  const handleResetDemoNotifications = () => {
    setDemoNotifications(INITIAL_DEMO_NOTIFICATIONS);
  };

  const handleSyncBudgetAlerts = React.useCallback(async (alerts) => {
    const token = localStorage.getItem("token");
    if (!token || !Array.isArray(alerts) || alerts.length === 0) return;
    try {
      const res = await apiRequest(
        "post",
        "/api/notifications/sync",
        { budgetAlerts: alerts },
        {
          headers: {
            "x-auth-token": token,
            Authorization: `Bearer ${token}`
          }
        }
      );
      if (res?.data?.notifications) {
        setNotifications(res.data.notifications);
        setUnreadCount(res.data.unreadCount || 0);
      }
    } catch {
      // non-blocking
    }
  }, []);

  useEffect(() => {
    if (!userData.email) return;

    const savedTransactions = JSON.parse(
      localStorage.getItem(`${userData.email}_transactions`)
    );

    if (savedTransactions) {
      setTransactions(savedTransactions);
    } else {
      setTransactions([]);
    }
  }, [userData.email]);

  useEffect(() => {
    if (!userData.email) return;

    localStorage.setItem(
      `${userData.email}_transactions`,
      JSON.stringify(transactions)
    );
  }, [transactions, userData.email]);

  // Show 0 when no transactions have been added yet
  useEffect(() => {
    if (!userData.email) return;

    let computedIncome = 0;
    let computedExpenses = 0;

    if (transactions && transactions.length > 0) {
      transactions.forEach((tx) => {
        const amount = parseFloat(tx.amount) || 0;
        if (tx.type?.toLowerCase() === "income" || tx.category?.toLowerCase() === "income") {
          computedIncome += amount;
        } else {
          computedExpenses += amount;
        }
      });
    }

    // No transactions = show zeroes. Do NOT fall back to profile income/expenses.
    const computedBalance = computedIncome - computedExpenses;
    let computedSavingsRate = 0;

    if (computedIncome > 0) {
      computedSavingsRate = ((computedIncome - computedExpenses) / computedIncome) * 100;
      if (computedSavingsRate < 0) computedSavingsRate = 0;
    }

    setMetrics({
      balance: computedBalance,
      income: computedIncome,
      expenses: computedExpenses,
      savingsRate: parseFloat(computedSavingsRate.toFixed(1))
    });
  }, [transactions, userData.email]);

  const handleSaveTransaction = async (newTx) => {
    const listToAdd = Array.isArray(newTx) ? newTx : [newTx];
    setTransactions((prev) => [...prev, ...listToAdd]);
    setIsTransactionOpen(false);

    // Log real transaction notification to Firestore
    const token = localStorage.getItem("token");
    if (token && listToAdd.length > 0) {
      const first = listToAdd[0];
      const summaryDesc =
        listToAdd.length > 1
          ? `${listToAdd.length} transactions recorded from CSV import.`
          : `Your ${String(first.type || "Expense").toLowerCase()} of ₹${Number(first.amount || 0).toLocaleString("en-IN")} (${first.title || first.description || first.category}) has been recorded.`;
      try {
        const res = await apiRequest(
          "post",
          "/api/notifications",
          {
            title: "Transaction Recorded",
            description: summaryDesc,
            category: "Transaction Notifications",
            type: "success",
            status: "Recorded",
            targetSection: "dashboard",
            targetAnchor: "transactions-report-section"
          },
          {
            headers: {
              "x-auth-token": token,
              Authorization: `Bearer ${token}`
            }
          }
        );
        if (res?.data?.notification) {
          setNotifications((prev) => [res.data.notification, ...prev]);
        }
      } catch {
        // non-blocking notification log
      }
    }
  };

  const handleUpdateTransaction = (index, updatedTx) => {
    setTransactions((prev) => prev.map((tx, idx) => (idx === index ? updatedTx : tx)));
  };

  const handleDeleteTransaction = (index) => {
    setTransactions((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleManualSave = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;

      const rawIncome = String(profileSnapshot.monthlyIncome || "0");
      const rawExpenses = String(profileSnapshot.monthlyExpenses || "0");
      const rawHorizon = String(profileSnapshot.investmentHorizon || "0");

      const cleanIncome = rawIncome.replace(/[₹,]/g, "");
      const cleanExpenses = rawExpenses.replace(/[₹,]/g, "");
      const cleanHorizon = rawHorizon.replace(/[^0-9]/g, "");

      const payload = {
        name: userData.name,
        age: profileSnapshot.age,
        phone: profileSnapshot.phone,
        occupation: profileSnapshot.occupation,
        employmentType: profileSnapshot.employmentType,
        city: profileSnapshot.city,
        dependents: profileSnapshot.dependents,
        monthlyIncome: cleanIncome,
        monthlyExpenses: cleanExpenses,
        riskTolerance: profileSnapshot.riskAppetite,
        investmentTimeline: cleanHorizon,
        financialGoals: profileSnapshot.financialGoal,
        profileCompleted: true
      };

      const reqConfig = {
        headers: {
          "x-auth-token": token,
          "Authorization": `Bearer ${token}`
        }
      };

      await apiRequest("post", "/api/profile", payload, reqConfig);

      alert("Saved successfully!");
    } catch (error) {
      alert(error.response?.data?.msg || "Failed to backup parameters online");
    }
  };
  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    sessionStorage.clear();
    navigate("/", { replace: true });
  };



  const filteredTransactions = (() => {
    if (!transactions || transactions.length === 0) return [];

    const dates = transactions.map(tx => new Date(tx.date));
    const latestDate = new Date(Math.max(...dates));

    return transactions.filter((tx) => {
      const txDate = new Date(tx.date);
      switch (selectedPeriod) {
        case "last_30_days":
          return txDate >= new Date(latestDate.getFullYear(), latestDate.getMonth(), latestDate.getDate() - 30);
        case "last_3_months":
          return txDate >= new Date(latestDate.getFullYear(), latestDate.getMonth() - 3, latestDate.getDate());
        case "last_6_months":
          return txDate >= new Date(latestDate.getFullYear(), latestDate.getMonth() - 6, latestDate.getDate());
        case "last_year":
          return txDate >= new Date(latestDate.getFullYear() - 1, latestDate.getMonth(), latestDate.getDate());
        default:
          return true;
      }
    });
  })();

  // Only compute from actual transactions, not profile fallback
  let totalIncome = 0;
  let totalExpenses = 0;

  if (filteredTransactions.length > 0) {
    filteredTransactions.forEach(tx => {
      const amount = parseFloat(String(tx.amount).replace(/[₹,]/g, "")) || 0;
      const typeNormalized = (tx.type || "").toLowerCase().trim();
      const catNormalized = (tx.category || "").toLowerCase().trim();

      if (typeNormalized === "income" || catNormalized === "income") {
        totalIncome += amount;
      } else {
        totalExpenses += amount;
      }
    });
  }
  // No transactions → all zeroes

  const calculatedBalance = totalIncome - totalExpenses;
  let calculatedSavingsRate = 0;

  if (totalIncome > 0 && totalIncome >= totalExpenses) {
    calculatedSavingsRate = ((calculatedBalance / totalIncome) * 100);
  }

  const liveMetrics = {
    balance: calculatedBalance,
    income: totalIncome,
    expenses: totalExpenses,
    savingsRate: calculatedSavingsRate.toFixed(1)
  };

  const getTimelineData = () => {
    if (filteredTransactions.length === 0) {
      return [{ name: "Current Month", Income: totalIncome, Expenses: totalExpenses }];
    }

    const sorted = [...filteredTransactions].sort((a, b) => new Date(a.date) - new Date(b.date));
    let runningIncome = 0;
    let runningExpenses = 0;

    return sorted.map((tx) => {
      const amt = parseFloat(String(tx.amount).replace(/[₹,]/g, "")) || 0;
      const typeNormalized = (tx.type || "").toLowerCase().trim();
      const catNormalized = (tx.category || "").toLowerCase().trim();

      if (typeNormalized === "income" || catNormalized === "income") {
        runningIncome += amt;
      } else {
        runningExpenses += amt;
      }

      return {
        name: new Date(tx.date).toLocaleDateString("en-IN", { month: "short", day: "numeric" }),
        Income: runningIncome,
        Expenses: runningExpenses
      };
    });
  };

  const getDoughnutData = () => {
    if (filteredTransactions.length === 0) {
      return [{ name: "Profile Expenses Base", value: totalExpenses, fillColor: "#ef4444" }];
    }
    const categories = {};
    filteredTransactions.forEach(tx => {
      const typeNormalized = (tx.type || "").toLowerCase().trim();
      const catNormalized = (tx.category || "").toLowerCase().trim();

      if (typeNormalized !== "income" && catNormalized !== "income") {
        const cat = tx.category || "Other";
        categories[cat] = (categories[cat] || 0) + (parseFloat(String(tx.amount).replace(/[₹,]/g, "")) || 0);
      }
    });

    const chartArray = Object.keys(categories).map(key => ({
      name: key,
      value: categories[key]
    }));

    return chartArray.length > 0 ? chartArray : [{ name: "No Expenses", value: 1, fillColor: "#e2e8f0" }];
  };

  const PIE_COLORS = ["#2563eb", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];

  return (
    <div className="dashboard-root-layout">
      <div className="ambient-blur-one"></div>
      <div className="ambient-blur-two"></div>

      {showToast && <div className="success-toast">Welcome back</div>}

      <aside className="fixed-sidebar-container">
        <div className="sidebar-brand-area">
          <div className="logo-main">Fin<span>Twin</span></div>
        </div>
        <nav className="sidebar-navigation-links">
          <div className={`nav-link-item ${activeSection === "dashboard" ? "active" : ""}`} onClick={() => setActiveSection("dashboard")}>
            <LayoutDashboard size={18} /> <span>{t('nav_dashboard', 'Dashboard')}</span>
          </div>
          <div className={`nav-link-item ${activeSection === "advisor" ? "active" : ""}`} onClick={() => setActiveSection("advisor")}>
            <MessageSquareCode size={18} /> <span>{t('nav_advisor', 'AI Advisor')}</span>
          </div>
          <div className={`nav-link-item ${activeSection === "stocks" ? "active" : ""}`} onClick={() => setActiveSection("stocks")}>
            <BarChart3 size={18} /> <span>{t('nav_stocks', 'Stocks')}</span>
          </div>
          <div className={`nav-link-item ${activeSection === "loans" ? "active" : ""}`} onClick={() => setActiveSection("loans")}>
            <Landmark size={18} /> <span>{t('nav_loans', 'Loans')}</span>
          </div>
          <div className={`nav-link-item ${activeSection === "investments" ? "active" : ""}`} onClick={() => setActiveSection("investments")}>
            <TrendingUp size={18} /> <span>{t('nav_investments', 'Investments')}</span>
          </div>
          <div className={`nav-link-item ${activeSection === "insurance" ? "active" : ""}`} onClick={() => setActiveSection("insurance")}>
            <HeartPulse size={18} /> <span>{t('nav_insurance', 'Insurance')}</span>
          </div>
          <div className={`nav-link-item ${activeSection === "budget" ? "active" : ""}`} onClick={() => setActiveSection("budget")}>
            <Wallet size={18} /> <span>{t('nav_budget', 'Budget Planning')}</span>
          </div>
          <div className={`nav-link-item ${activeSection === "schemes" ? "active" : ""}`} onClick={() => setActiveSection("schemes")}>
            <ShieldCheck size={18} /> <span>{t('nav_schemes', 'Schemes')}</span>
          </div>
          <div className={`nav-link-item ${activeSection === "goals" ? "active" : ""}`} onClick={() => setActiveSection("goals")}>
            <Target size={18} /> <span>{t('nav_goals', 'Goals')}</span>
          </div>
          <div className={`nav-link-item ${activeSection === "assets" ? "active" : ""}`} onClick={() => setActiveSection("assets")}>
            <Building2 size={18} /> <span>{t('nav_assets', 'Assets')}</span>
          </div>
          <div className={`nav-link-item ${activeSection === "documents" ? "active" : ""}`} onClick={() => setActiveSection("documents")}>
            <FileText size={18} /> <span>{t('nav_documents', 'Documents')}</span>
          </div>
          <div className={`nav-link-item ${activeSection === "notifications" ? "active" : ""}`} onClick={() => setActiveSection("notifications")}>
            <Bell size={18} /> <span>{t('nav_notifications', 'Notifications')}</span>
            {combinedUnreadCount > 0 && <span className="nav-badge-count">{combinedUnreadCount}</span>}
          </div>
          <div className={`nav-link-item ${activeSection === "settings" ? "active" : ""}`} onClick={() => setActiveSection("settings")}>
            <Settings size={18} /> <span>{t('nav_settings', 'Settings')}</span>
          </div>
        </nav>

        <div
          className={`sidebar-user-footer ${activeSection === "profile" ? "active" : ""}`}
          onClick={() => setActiveSection("profile")}
          style={{ cursor: "pointer" }}
        >
          <div className="user-avatar-circle">
            {userData.name ? userData.name.charAt(0).toUpperCase() : "U"}
          </div>
          <div className="user-detail-meta">
            <span className="name">{userData.name || "User"}</span>
            <span className="email">{userData.email || "Validating..."}</span>
          </div>
        </div>
      </aside>

      <main className="dashboard-main-content">

        {activeSection === "dashboard" && (
          <>
            <header className="workspace-action-header">
              <div className="header-greeting-box">
                <p>{t('nav_dashboard', 'Dashboard')}</p>
                <h2>{t('dash_welcome_back', 'Welcome back')}, {userData.name || "User"}</h2>
                <p>{t('dash_params_loaded', 'Your active capital parameters are loaded')}</p>
              </div>

              <div className="header-controls-stack">
                <div className="header-top-icons-row">
                  <div className="notif-wrapper">
                    <button
                      type="button"
                      className="header-icon-btn"
                      onClick={() => setIsNotificationOpen((prev) => !prev)}
                      aria-label={t('notif_title', 'Notifications')}
                      title={t('notif_title', 'Notifications')}
                    >
                      <Bell size={18} />
                      {combinedUnreadCount > 0 && <span className="notif-unread-badge">{combinedUnreadCount}</span>}
                    </button>

                    {isNotificationOpen && (
                      <div className="notif-dropdown-panel">
                        <div className="notif-panel-header">
                          <div className="notif-panel-title">
                            <span>{t('notif_title', 'Notifications')}</span>
                            {combinedUnreadCount > 0 && <span className="notif-count-pill">{combinedUnreadCount}</span>}
                          </div>
                          <div className="notif-panel-actions">
                            {combinedUnreadCount > 0 && (
                              <button
                                type="button"
                                className="notif-mark-all-btn"
                                onClick={handleMarkAllNotificationsRead}
                              >
                                {t('notif_mark_all_read', 'Mark all read')}
                              </button>
                            )}
                            <button
                              type="button"
                              className="notif-close-btn"
                              onClick={() => setIsNotificationOpen(false)}
                              aria-label={t('notif_close', 'Close')}
                            >
                              <X size={16} />
                            </button>
                          </div>
                        </div>

                        <div className="notif-panel-list">
                          {combinedNotifications.length === 0 ? (
                            <div className="notif-empty-state">
                              <Bell size={24} />
                              <p>{t('notif_empty', "You're all caught up! No notifications right now.")}</p>
                            </div>
                          ) : (
                            combinedNotifications.slice(0, 8).map((n) => (
                              <button
                                key={n.id}
                                type="button"
                                className={`notif-item ${!n.read ? "unread" : ""}`}
                                onClick={() => handleNotificationClick(n)}
                              >
                                <div className={`notif-type-icon ${n.type || "info"}`}>
                                  {n.type === "success" ? (
                                    <CheckCircle2 size={16} />
                                  ) : n.type === "warning" ? (
                                    <AlertTriangle size={16} />
                                  ) : (
                                    <Clock size={16} />
                                  )}
                                </div>
                                <div className="notif-item-content">
                                  <div className="notif-item-top">
                                    <span className="notif-item-title">{n.title}</span>
                                    {n.isDemo ? (
                                      <span className="notif-item-status">Demo</span>
                                    ) : n.status ? (
                                      <span className="notif-item-status">{n.status}</span>
                                    ) : null}
                                  </div>
                                  <p className="notif-item-desc">{n.description}</p>
                                  <span className="notif-item-time">
                                    {n.createdAt ? new Date(n.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : ""}
                                  </span>
                                </div>
                                {!n.read && <span className="notif-unread-dot"></span>}
                              </button>
                            ))
                          )}
                        </div>

                        <div className="notif-panel-footer">
                          <button
                            type="button"
                            className="notif-view-all-btn"
                            onClick={() => {
                              setIsNotificationOpen(false);
                              setActiveSection("notifications");
                            }}
                          >
                            View All Notifications ({combinedNotifications.length})
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    className="header-icon-btn profile-icon-btn"
                    onClick={() => {
                      setIsNotificationOpen(false);
                      setActiveSection("profile");
                    }}
                    aria-label={t('nav_profile', 'My Profile')}
                    title={t('nav_profile', 'My Profile')}
                  >
                    <User size={18} />
                  </button>
                </div>

                <div className="header-controls-group">
                  <div className="select-dropdown-style">
                    <Calendar size={14} />
                    <select
                      value={selectedPeriod}
                      onChange={(e) => setSelectedPeriod(e.target.value)}
                    >
                      <option value="all">{t('dash_all_data', 'All Data')}</option>
                      <option value="last_30_days">{t('dash_last_30', 'Last 30 days')}</option>
                      <option value="last_3_months">{t('dash_last_3m', 'Last 3 months')}</option>
                      <option value="last_6_months">{t('dash_last_6m', 'Last 6 months')}</option>
                      <option value="last_year">{t('dash_last_yr', 'Last year')}</option>
                    </select>
                  </div>

                  <button
                    className="primary-action-btn"
                    onClick={() => setIsTransactionOpen(true)}
                  >
                    <Plus size={16} />
                    <span>{t('dash_add_transaction', 'Add Transaction')}</span>
                  </button>
                </div>
              </div>
            </header>

            <section className="metrics-summary-grid">
              <div className="metric-card-item">
                <span className="metric-label">{t('dash_total_balance', 'AVAILABLE BALANCE')}</span>
                <h3 className="metric-value">₹{metrics.balance.toLocaleString("en-IN")}</h3>
              </div>
              <div className="metric-card-item">
                <span className="metric-label">{t('dash_monthly_income', 'TOTAL INCOME')}</span>
                <h3 className="metric-value success">₹{metrics.income.toLocaleString("en-IN")}</h3>
              </div>
              <div className="metric-card-item">
                <span className="metric-label">{t('dash_monthly_expenses', 'TOTAL EXPENSES')}</span>
                <h3 className="metric-value danger">₹{metrics.expenses.toLocaleString("en-IN")}</h3>
              </div>
              <div className="metric-card-item">
                <span className="metric-label">{t('dash_savings_rate', 'SAVINGS RATE')}</span>
                <h3 className="metric-value interest">{metrics.savingsRate}%</h3>
              </div>
            </section>
            <section className="charts-visual-container">
              <div className="chart-card-wrapper area-timeline-card">
                <h4>{t('dash_income_vs_expense', 'Income vs Expense Analysis')}</h4>
                <div className="recharts-responsive-container-box">
                  <ResponsiveContainer width="100%" height={240}>
                    <AreaChart data={getTimelineData()}>
                      <defs>
                        <linearGradient id="incomeColor" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.15} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="expenseColor" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#ef4444" stopOpacity={0.15} />
                          <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} />
                      <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                      <Tooltip />
                      <Area type="monotone" dataKey="Income" stroke="#10b981" fillOpacity={1} fill="url(#incomeColor)" strokeWidth={2} />
                      <Area type="monotone" dataKey="Expenses" stroke="#ef4444" fillOpacity={1} fill="url(#expenseColor)" strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="chart-card-wrapper pie-allocation-card">
                <h4>{t('dash_expense_by_category', 'Expense by Category')}</h4>
                <div className="recharts-responsive-container-box pie-layout-box">
                  <ResponsiveContainer width="100%" height={180}>
                    <PieChart>
                      <Pie
                        data={getDoughnutData()}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={70}
                        paddingAngle={4}
                        dataKey="value"
                      >
                        {getDoughnutData().map((entry, index) => (
                          /* FIXED: Updated entry.color to entry.fillColor to match data engine maps */
                          <Cell key={`cell-${index}`} fill={entry.fillColor || PIE_COLORS[index % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pie-custom-legends">
                    {getDoughnutData().slice(0, 3).map((item, idx) => (
                      <div className="legend-row-item" key={idx}>
                        {/* FIXED: Updated item.color to item.fillColor for baseline style loading */}
                        <span className="legend-dot" style={{ backgroundColor: item.fillColor || PIE_COLORS[idx % PIE_COLORS.length] }}></span>
                        <span className="legend-name">{item.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* SMART BUDGET OVERVIEW CARD */}
            {(() => {
              const nowMonth = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
              let mIncome = 0;
              let mExpenses = 0;
              transactions.forEach((tx) => {
                const d = tx?.date ? new Date(tx.date) : null;
                const txM = d && !Number.isNaN(d.getTime())
                  ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
                  : nowMonth;
                if (txM !== nowMonth) return;
                const amt = parseFloat(String(tx.amount).replace(/[₹,]/g, "")) || 0;
                const typeNorm = String(tx.type || "").toLowerCase().trim();
                const catNorm = String(tx.category || "").toLowerCase().trim();
                if (typeNorm === "income" || catNorm === "income") {
                  mIncome += amt;
                } else {
                  mExpenses += amt;
                }
              });
              const mRemaining = mIncome - mExpenses;
              const mSavingsRate = mIncome > 0 ? ((mRemaining / mIncome) * 100).toFixed(1) : "0.0";
              return (
                <section className="dash-module-panel">
                  <div className="panel-header-sub">
                    <div>
                      <h4>{t('dash_budget_overview', 'Monthly Budget Overview')} ({nowMonth})</h4>
                      <p className="dash-panel-sub">Real-time income, category expenses, remaining cash flow, and savings rate</p>
                    </div>
                    <button type="button" className="dash-link-btn" onClick={() => setActiveSection("budget")}>
                      {t('nav_budget', 'Budget Planning')} <ArrowRight size={14} />
                    </button>
                  </div>
                  <div className="dash-mini-metrics">
                    <div className="dash-mini-stat">
                      <span>Monthly Income</span>
                      <strong className="success">₹{mIncome.toLocaleString("en-IN")}</strong>
                    </div>
                    <div className="dash-mini-stat">
                      <span>Monthly Expenses</span>
                      <strong className="danger">₹{mExpenses.toLocaleString("en-IN")}</strong>
                    </div>
                    <div className="dash-mini-stat">
                      <span>Remaining Balance</span>
                      <strong className={mRemaining < 0 ? "danger" : ""}>
                        {mRemaining < 0 ? "-" : ""}₹{Math.abs(Math.round(mRemaining)).toLocaleString("en-IN")}
                      </strong>
                    </div>
                    <div className="dash-mini-stat">
                      <span>Savings Rate</span>
                      <strong>{mSavingsRate}%</strong>
                    </div>
                  </div>
                </section>
              );
            })()}

            {/* LOANS TAKEN SUMMARY BLOCK */}
            <section className="dash-module-panel">
              <div className="panel-header-sub">
                <div>
                  <h4>{t('dash_loans_taken', 'Loans Taken')}</h4>
                  <p className="dash-panel-sub">Active borrowing obligations and monthly EMI commitments</p>
                </div>
                <button type="button" className="dash-link-btn" onClick={() => setActiveSection("loans")}>
                  {t('dash_manage_loans', 'Manage Loans')} <ArrowRight size={14} />
                </button>
              </div>
              {dashboardLoans.length === 0 ? (
                <div className="dash-empty-inline">
                  <span>No active loans recorded yet.</span>
                </div>
              ) : (
                <>
                  <div className="dash-mini-metrics">
                    <div className="dash-mini-stat">
                      <span>Active Loans</span>
                      <strong>{dashboardLoans.length}</strong>
                    </div>
                    <div className="dash-mini-stat">
                      <span>Total Outstanding</span>
                      <strong>₹{dashboardLoans.reduce((s, l) => s + (Number(l.outstanding) || 0), 0).toLocaleString("en-IN")}</strong>
                    </div>
                    <div className="dash-mini-stat">
                      <span>Total Monthly EMI</span>
                      <strong>₹{dashboardLoans.reduce((s, l) => s + (Number(l.emi) || 0), 0).toLocaleString("en-IN")}/mo</strong>
                    </div>
                  </div>
                  <div className="dash-item-cards-grid">
                    {dashboardLoans.slice(0, 3).map((loan, i) => (
                      <div key={loan.id || i} className="dash-item-card">
                        <div className="dash-item-top">
                          <span className="dash-item-badge blue">{loan.type || "Loan"}</span>
                          <span className="dash-item-meta">{loan.rate}% p.a.</span>
                        </div>
                        <h5>{loan.name}</h5>
                        <p className="dash-item-sub">{loan.bank}</p>
                        <div className="dash-item-footer">
                          <span>EMI: <strong>₹{Number(loan.emi || 0).toLocaleString("en-IN")}</strong></span>
                          <span>Bal: <strong>₹{Number(loan.outstanding || 0).toLocaleString("en-IN")}</strong></span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </section>

            {/* INVESTMENTS DONE SUMMARY BLOCK */}
            <section className="dash-module-panel">
              <div className="panel-header-sub">
                <div>
                  <h4>{t('dash_investments_done', 'Investments Done')}</h4>
                  <p className="dash-panel-sub">Active portfolio holdings across mutual funds, equity, deposits, and gold</p>
                </div>
                <button type="button" className="dash-link-btn" onClick={() => setActiveSection("investments")}>
                  {t('dash_view_portfolio', 'View Portfolio')} <ArrowRight size={14} />
                </button>
              </div>
              {dashboardInvestments.length === 0 ? (
                <div className="dash-empty-inline">
                  <span>No investments recorded yet.</span>
                </div>
              ) : (
                <>
                  <div className="dash-mini-metrics">
                    <div className="dash-mini-stat">
                      <span>Total Invested</span>
                      <strong>₹{dashboardInvestments.reduce((s, inv) => s + (Number(inv.investedAmount) || 0), 0).toLocaleString("en-IN")}</strong>
                    </div>
                    <div className="dash-mini-stat">
                      <span>Current Value</span>
                      <strong className="success">₹{dashboardInvestments.reduce((s, inv) => s + (Number(inv.currentValue) || 0), 0).toLocaleString("en-IN")}</strong>
                    </div>
                    <div className="dash-mini-stat">
                      <span>Holdings Count</span>
                      <strong>{dashboardInvestments.length}</strong>
                    </div>
                  </div>
                  <div className="dash-item-cards-grid">
                    {dashboardInvestments.slice(0, 3).map((inv, i) => (
                      <div key={inv.id || i} className="dash-item-card">
                        <div className="dash-item-top">
                          <span className="dash-item-badge green">{(inv.category || "Investment").replace("_", " ")}</span>
                          {inv.cagr && <span className="dash-item-meta">{inv.cagr}% CAGR</span>}
                        </div>
                        <h5>{inv.name}</h5>
                        <p className="dash-item-sub">{inv.institution || "Portfolio"}</p>
                        <div className="dash-item-footer">
                          <span>Invested: <strong>₹{Number(inv.investedAmount || 0).toLocaleString("en-IN")}</strong></span>
                          <span>Value: <strong>₹{Number(inv.currentValue || 0).toLocaleString("en-IN")}</strong></span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </section>

            {/* INSURANCE PROTECTION & RISK COVER BLOCK (IMMEDIATELY BELOW INVESTMENTS) */}
            <section className="dash-module-panel">
              <div className="panel-header-sub">
                <div>
                  <h4>{t('dash_insurance_taken', 'Insurance Protection & Risk Cover')}</h4>
                  <p className="dash-panel-sub">{t('ins_subtitle', 'Family protection policies, term life safety nets, health top-ups, and auto insurance policies.')}</p>
                </div>
                <button type="button" className="dash-link-btn" onClick={() => setActiveSection("insurance")}>
                  {t('dash_manage_insurance', 'Manage Insurance')} <ArrowRight size={14} />
                </button>
              </div>
              <div className="dash-mini-metrics">
                <div className="dash-mini-stat">
                  <span>{t('ins_total_shield', 'Total Family Protection Shield')}</span>
                  <strong>
                    ₹{insurancePolicies.filter(p => p.status !== "Expired" && p.status !== "Lapsed" && (p.category === "Life Insurance" || p.category === "Personal Accident")).reduce((s, p) => s + (Number(p.coverageAmount) || 0), 0).toLocaleString("en-IN")}
                  </strong>
                </div>
                <div className="dash-mini-stat">
                  <span>{t('ins_life_cover', 'Total Life Insurance Coverage')}</span>
                  <strong>
                    ₹{insurancePolicies.filter(p => p.status !== "Expired" && p.status !== "Lapsed" && p.category === "Life Insurance").reduce((s, p) => s + (Number(p.coverageAmount) || 0), 0).toLocaleString("en-IN")}
                  </strong>
                </div>
                <div className="dash-mini-stat">
                  <span>{t('ins_health_cover', 'Total Health Insurance Coverage')}</span>
                  <strong>
                    ₹{insurancePolicies.filter(p => p.status !== "Expired" && p.status !== "Lapsed" && p.category === "Health Insurance").reduce((s, p) => s + (Number(p.coverageAmount) || 0), 0).toLocaleString("en-IN")}
                  </strong>
                </div>
              </div>
              {insurancePolicies.length === 0 ? (
                <div className="dash-empty-inline">
                  <span>{t('ins_empty_title', 'No Insurance Policies Added Yet')}</span>
                  <button type="button" className="dash-inline-cta" onClick={() => setActiveSection("insurance")}>
                    + {t('ins_add_policy', 'Add Policy')}
                  </button>
                </div>
              ) : (
                <div className="dash-item-cards-grid">
                  {insurancePolicies.slice(0, 3).map((pol) => (
                    <div key={pol.id} className="dash-item-card">
                      <div className="dash-item-top">
                        <span className="dash-item-badge burgundy">{pol.category}</span>
                        <span className={`dash-status-pill ${pol.status === "Expired" || pol.status === "Lapsed" ? "expired" : pol.status === "Expiring Soon" || pol.status === "Renewal Due" ? "due" : "active"}`}>
                          {pol.status}
                        </span>
                      </div>
                      <h5>{pol.policyName}</h5>
                      <p className="dash-item-sub">{pol.provider}</p>
                      <div className="dash-item-footer">
                        <span>Cover: <strong>₹{Number(pol.coverageAmount || 0).toLocaleString("en-IN")}</strong></span>
                        <span>Renewal: <strong>{pol.nextRenewalDate ? new Date(pol.nextRenewalDate).toLocaleDateString("en-IN") : "Not Set"}</strong></span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* EMERGENCY FUND BLOCK */}
            {(() => {
              const efGoal = dashboardGoals.find((g) => /emergency/i.test(g.title || "") || /safety/i.test(g.category || ""));
              const efSaved = Number(efGoal?.savedAmount || 0);
              const efTarget = Number(efGoal?.targetAmount || 0);
              const efPct = efTarget > 0 ? Math.min(100, Math.round((efSaved / efTarget) * 100)) : 0;
              return (
                <section className="dash-module-panel">
                  <div className="panel-header-sub">
                    <div>
                      <h4>{t('dash_emergency_fund', 'Emergency Fund')}</h4>
                      <p className="dash-panel-sub">Liquid safety reserve for unexpected financial contingencies</p>
                    </div>
                    <button type="button" className="dash-link-btn" onClick={() => setActiveSection("goals")}>
                      {t('dash_manage_goals', 'Manage Goals')} <ArrowRight size={14} />
                    </button>
                  </div>
                  {!efGoal ? (
                    <div className="dash-empty-inline">
                      <span>No Emergency Fund goal configured yet.</span>
                      <button type="button" className="dash-inline-cta" onClick={() => setActiveSection("goals")}>
                        + {t('goals_add_goal', 'Add Goal')}
                      </button>
                    </div>
                  ) : (
                    <div className="dash-ef-card">
                      <div className="dash-ef-header">
                        <div>
                          <h5>{efGoal.title}</h5>
                          <p>Monthly Contribution: ₹{Number(efGoal.monthlyContribution || 0).toLocaleString("en-IN")}/mo • Target Date: {efGoal.targetDate ? new Date(efGoal.targetDate).toLocaleDateString("en-IN") : "Not Set"}</p>
                        </div>
                        <span className="dash-ef-pct">{efPct}%</span>
                      </div>
                      <div className="dash-ef-progress-track">
                        <div className="dash-ef-progress-fill" style={{ width: `${efPct}%` }}></div>
                      </div>
                      <div className="dash-ef-footer">
                        <span>Saved: <strong>₹{efSaved.toLocaleString("en-IN")}</strong></span>
                        <span>Target: <strong>₹{efTarget.toLocaleString("en-IN")}</strong></span>
                      </div>
                    </div>
                  )}
                </section>
              );
            })()}

            <section className="transactions-ledger-panel" id="transactions-report-section">
              <div className="panel-header-sub">
                <h4>{t('dash_recent_transactions', 'Transaction Records')}</h4>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <span className="total-tx-count">{filteredTransactions.length} {t('dash_active_lines', 'Active Lines')}</span>
                  {filteredTransactions.length > 0 && (
                    <button
                      className="print-report-btn"
                      onClick={() => window.print()}
                      title="Download / Print Report"
                    >
                      ⬇ {t('dash_download_report', 'Download Report')}
                    </button>
                  )}
                </div>
              </div>
              <div className="table-responsive-wrapper">
                {filteredTransactions.length === 0 ? (
                  <div className="empty-ledger-state">
                    <Compass size={28} />
                    <p>{t('dash_no_tx', 'No Transactions yet')}</p>
                  </div>
                ) : (
                  <table className="ledger-data-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Reference Element</th>
                        <th>Category</th>
                        <th>Vector</th>
                        <th style={{ textAlign: "right" }}>Quantum Weight</th>
                        <th style={{ textAlign: "right" }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredTransactions.map((tx, idx) => {
                        // Normalize the string type to avoid case sensitivity bugs
                        const txTypeLower = (tx.type || "").toLowerCase().trim();
                        const isIncome = txTypeLower === "income";
                        const originalIdx = transactions.indexOf(tx);

                        return (
                          <tr key={idx}>
                            <td>{new Date(tx.date).toLocaleDateString("en-IN")}</td>
                            <td className="bold-desc">{tx.description}</td>
                            <td><span className="table-badge-cat">{tx.category}</span></td>
                            <td>
                              {/* FIXED: Using clean lowercase checker variable */}
                              <span className={`vector-badge ${isIncome ? "inflow" : "outflow"}`}>
                                {isIncome ? "Inflow Stream" : "Settlement"}
                              </span>
                            </td>
                            {/* FIXED: Using clean lowercase checker variable */}
                            <td className={`quantum-cell ${isIncome ? "success" : "danger"}`} style={{ textAlign: "right" }}>
                              {isIncome ? "+" : "-"} ₹{parseFloat(tx.amount).toLocaleString("en-IN")}
                            </td>
                            <td style={{ textAlign: "right" }}>
                              <button
                                type="button"
                                className="tx-del-inline-btn"
                                title="Delete transaction"
                                onClick={() => {
                                  if (window.confirm("Remove this transaction? Budget metrics will recalculate.")) {
                                    handleDeleteTransaction(originalIdx !== -1 ? originalIdx : idx);
                                  }
                                }}
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </section>
          </>
        )}

        {/* 2. AI ADVISOR WORKSPACE (ChatGPT-Style Conversational Interface) */}
        {activeSection === "advisor" && (
          <AIAdvisor profile={profileSnapshot} />
        )}

        {/* 2B. STOCKS MARKET EXPLORER */}
        {activeSection === "stocks" && (
          <StocksPage />
        )}

        {/* 3. LOANS MANAGEMENT & BANK EXPLORER */}
        {activeSection === "loans" && (
          <LoansPage profile={profileSnapshot} />
        )}

        {/* 4. INVESTMENTS PORTFOLIO */}
        {activeSection === "investments" && (
          <InvestmentsPage
            profile={profileSnapshot}
            onInvestmentsChange={(updatedList) => setDashboardInvestments(updatedList)}
          />
        )}

        {/* 5. INSURANCE PROTECTION & RISK COVER */}
        {activeSection === "insurance" && (
          <InsurancePage
            policies={insurancePolicies}
            profile={profileSnapshot}
            onPoliciesChange={(updatedList) => setInsurancePolicies(updatedList)}
            onNavigateDocuments={() => setActiveSection("documents")}
          />
        )}

        {/* 5B. SMART BUDGET PLANNING */}
        {activeSection === "budget" && (
          <BudgetPlanningPage
            transactions={transactions}
            profile={profileSnapshot}
            userEmail={userData.email}
            onAddTransactionClick={() => setIsTransactionOpen(true)}
            onUpdateTransaction={handleUpdateTransaction}
            onDeleteTransaction={handleDeleteTransaction}
            onSyncBudgetAlerts={handleSyncBudgetAlerts}
          />
        )}

        {/* 6. GOVERNMENT OF INDIA SCHEMES */}
        {activeSection === "schemes" && (
          <SchemesPage profile={profileSnapshot} />
        )}

        {/* 6. FINANCIAL GOALS */}
        {activeSection === "goals" && (
          <GoalsPage profile={profileSnapshot} />
        )}

        {/* 7. ASSETS TRACKING VIEW */}
        {activeSection === "assets" && (
          <div className="real-estate-section-wrapper" style={{ width: '100%' }}>
            <Assets
              profile={profileSnapshot}
              onAssetAdded={(updatedAssets) => {
                if (Array.isArray(updatedAssets)) {
                  setProfileSnapshot((prev) => ({ ...prev, assets: updatedAssets }));
                }
              }}
            />
          </div>
        )}

        {/* 8. FINANCIAL DOCUMENTS VAULT */}
        {activeSection === "documents" && (
          <DocumentsPage />
        )}

        {/* 8B. NOTIFICATIONS CENTER */}
        {activeSection === "notifications" && (
          <NotificationsPage
            notifications={combinedNotifications}
            onNotificationClick={handleNotificationClick}
            onMarkSingleRead={markSingleNotificationReadState}
            onMarkAllRead={handleMarkAllNotificationsRead}
            onDeleteNotification={handleDeleteNotification}
            onResetDemoNotifications={handleResetDemoNotifications}
          />
        )}

        {/* 9. SETTINGS & PREFERENCES */}
        {activeSection === "settings" && (
          <SettingsPage />
        )}


        {/* PROFILE CARD TAB VIEW - DYNAMIC FROM PROFILE SETUP LOCALSTORAGE SCREEN */}
        {activeSection === "profile" && (
          <div className="yields-section-wrapper">
            <div className="section-title-blurb" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <h3>{t('profile_title', 'My Profile')}</h3>
                <p>{t('profile_subtitle', 'Review and track your holistic structural account dimensions below.')}</p>
              </div>
              <button
                className="edit-profile-btn"
                onClick={handleOpenEditProfile}
              >
                ✏ {t('profile_edit', 'Edit Profile')}
              </button>
            </div>

            <div className="yields-metric-cards-subgrid" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
              <div className="yield-card-metric">
                <span className="sub-lbl"><User size={14} style={{ display: "inline", marginRight: "6px" }} /> {t('profile_name', 'Full Name')}</span>
                <h3>{userData.name || "Not Specified"}</h3>
              </div>
              <div className="yield-card-metric">
                <span className="sub-lbl"><Mail size={14} style={{ display: "inline", marginRight: "6px" }} /> {t('profile_email', 'Email Address')}</span>
                <h3 style={{ fontSize: "15px", wordBreak: "break-word" }}>{userData.email || "Not Specified"}</h3>
              </div>
              <div className="yield-card-metric">
                <span className="sub-lbl"><Phone size={14} style={{ display: "inline", marginRight: "6px" }} /> {t('profile_phone', 'Phone Number')}</span>
                <h3>{profileSnapshot.phone || "Not Provided"}</h3>
              </div>
              <div className="yield-card-metric">
                <span className="sub-lbl"><User size={14} style={{ display: "inline", marginRight: "6px" }} /> {t('profile_age', 'Age Context')}</span>
                <h3>{profileSnapshot.age}</h3>
              </div>
              <div className="yield-card-metric">
                <span className="sub-lbl"><Briefcase size={14} style={{ display: "inline", marginRight: "6px" }} /> {t('profile_occupation', 'Occupation / Role')}</span>
                <h3>{profileSnapshot.occupation}</h3>
              </div>
              <div className="yield-card-metric">
                <span className="sub-lbl"><BriefcaseBusiness size={14} style={{ display: "inline", marginRight: "6px" }} /> {t('profile_employment', 'Employment Nature')}</span>
                <h3>{profileSnapshot.employmentType}</h3>
              </div>
              <div className="yield-card-metric">
                <span className="sub-lbl"><MapPin size={14} style={{ display: "inline", marginRight: "6px" }} /> {t('profile_city', 'City Geolocation')}</span>
                <h3>{profileSnapshot.city}</h3>
              </div>
              <div className="yield-card-metric">
                <span className="sub-lbl">{t('dash_monthly_income', 'Monthly Income')}</span>
                <h3>{profileSnapshot.displayIncome || profileSnapshot.monthlyIncome}</h3>
              </div>
              <div className="yield-card-metric">
                <span className="sub-lbl">{t('dash_monthly_expenses', 'Monthly Expenses')}</span>
                <h3>{profileSnapshot.displayExpenses || profileSnapshot.monthlyExpenses}</h3>
              </div>
              <div className="yield-card-metric">
                <span className="sub-lbl">{t('profile_dependents', 'Registered Dependents')}</span>
                <h3>{profileSnapshot.dependents} Units</h3>
              </div>
              <div className="yield-card-metric">
                <span className="sub-lbl">{t('profile_risk', 'Risk Strategy')}</span>
                <h3 style={{ textTransform: "capitalize" }}>{profileSnapshot.riskAppetite}</h3>
              </div>
              <div className="yield-card-metric">
                <span className="sub-lbl"><CalendarDays size={14} style={{ display: "inline", marginRight: "6px" }} /> {t('profile_horizon', 'Horizon Metric')}</span>
                <h3>{profileSnapshot.investmentHorizon}</h3>
              </div>
              <div className="yield-card-metric">
                <span className="sub-lbl"><Globe size={14} style={{ display: "inline", marginRight: "6px" }} /> {t('profile_language', 'Preferred Language')}</span>
                <h3>{supportedLanguages.find((l) => l.code === language)?.nativeName || language}</h3>
              </div>
            </div>

            {/* DYNAMIC SHOW FOR FINANCIAL GOALS CARD */}
            {profileSnapshot.financialGoal && profileSnapshot.financialGoal !== "Not Set" && (
              <div className="yield-card-metric" style={{ marginTop: "20px", display: "flex", alignItems: "center", gap: "16px" }}>
                <div style={{ backgroundColor: "#eff6ff", padding: "12px", borderRadius: "8px", color: "#2563eb" }}>
                  <Target size={24} />
                </div>
                <div>
                  <span className="sub-lbl" style={{ fontSize: "12px", textTransform: "uppercase", fontWeight: "600", color: "#64748b" }}>{t('profile_goal', 'Primary Stated Financial Goal')}</span>
                  <h3 style={{ margin: "4px 0 0 0", fontSize: "18px", fontWeight: "600", color: "#0f172a" }}>{profileSnapshot.financialGoal}</h3>
                </div>
              </div>
            )}

            <div className="logout-container">
              <button className="logout-btn" onClick={handleLogout}>
                <LogOut size={18} />
                {t('profile_logout', 'Logout')}
              </button>
            </div>
          </div>
        )}

      </main>

      {/* FLOATING ADD TRANSACTION MODAL */}
      {isEditProfileOpen && (
        <div className="tx-modal-overlay" onClick={() => setIsEditProfileOpen(false)}>
          <div className="tx-modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "680px", maxHeight: "90vh", overflowY: "auto" }}>
            <div className="tx-modal-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #e2e8f0", padding: "16px 20px" }}>
              <div>
                <h3 style={{ margin: "0 0 4px 0", color: "#800020", fontSize: "19px" }}>Edit Financial Profile</h3>
                <p style={{ margin: 0, fontSize: "13px", color: "#64748b" }}>
                  Update your personal parameters to get tailored financial advice and calculations.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsEditProfileOpen(false)}
                style={{ background: "none", border: "none", fontSize: "22px", cursor: "pointer", color: "#64748b" }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEditProfile} style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "16px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", marginBottom: "5px", color: "#334155" }}>Full Name</label>
                  <input
                    type="text"
                    value={editProfileForm.name}
                    onChange={(e) => setEditProfileForm({ ...editProfileForm, name: e.target.value })}
                    style={{ width: "100%", padding: "9px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13.5px" }}
                    required
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", marginBottom: "5px", color: "#334155" }}>Age</label>
                  <input
                    type="number"
                    value={editProfileForm.age}
                    onChange={(e) => setEditProfileForm({ ...editProfileForm, age: e.target.value })}
                    style={{ width: "100%", padding: "9px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13.5px" }}
                    placeholder="e.g. 28"
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", marginBottom: "5px", color: "#334155" }}>Phone Number</label>
                  <input
                    type="text"
                    value={editProfileForm.phone}
                    onChange={(e) => setEditProfileForm({ ...editProfileForm, phone: e.target.value })}
                    style={{ width: "100%", padding: "9px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13.5px" }}
                    placeholder="+91 98765 43210"
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", marginBottom: "5px", color: "#334155" }}>City / Location</label>
                  <input
                    type="text"
                    value={editProfileForm.city}
                    onChange={(e) => setEditProfileForm({ ...editProfileForm, city: e.target.value })}
                    style={{ width: "100%", padding: "9px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13.5px" }}
                    placeholder="e.g. Mumbai, Maharashtra"
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", marginBottom: "5px", color: "#334155" }}>Occupation / Profession</label>
                  <input
                    type="text"
                    value={editProfileForm.occupation}
                    onChange={(e) => setEditProfileForm({ ...editProfileForm, occupation: e.target.value })}
                    style={{ width: "100%", padding: "9px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13.5px" }}
                    placeholder="e.g. Software Engineer, Doctor"
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", marginBottom: "5px", color: "#334155" }}>Employment Type</label>
                  <select
                    value={editProfileForm.employmentType}
                    onChange={(e) => setEditProfileForm({ ...editProfileForm, employmentType: e.target.value })}
                    style={{ width: "100%", padding: "9px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13.5px", background: "#fff" }}
                  >
                    <option value="Salaried">Salaried</option>
                    <option value="Self-Employed">Self-Employed / Freelancer</option>
                    <option value="Business Owner">Business Owner</option>
                    <option value="Student">Student</option>
                    <option value="Retired">Retired</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", marginBottom: "5px", color: "#334155" }}>Monthly In-Hand Income (₹)</label>
                  <input
                    type="number"
                    value={editProfileForm.monthlyIncome}
                    onChange={(e) => setEditProfileForm({ ...editProfileForm, monthlyIncome: e.target.value })}
                    style={{ width: "100%", padding: "9px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13.5px" }}
                    placeholder="e.g. 75000"
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", marginBottom: "5px", color: "#334155" }}>Monthly Expenses (₹)</label>
                  <input
                    type="number"
                    value={editProfileForm.monthlyExpenses}
                    onChange={(e) => setEditProfileForm({ ...editProfileForm, monthlyExpenses: e.target.value })}
                    style={{ width: "100%", padding: "9px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13.5px" }}
                    placeholder="e.g. 35000"
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", marginBottom: "5px", color: "#334155" }}>Registered Dependents</label>
                  <input
                    type="number"
                    value={editProfileForm.dependents}
                    onChange={(e) => setEditProfileForm({ ...editProfileForm, dependents: e.target.value })}
                    style={{ width: "100%", padding: "9px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13.5px" }}
                    placeholder="e.g. 2"
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", marginBottom: "5px", color: "#334155" }}>Risk Appetite</label>
                  <select
                    value={editProfileForm.riskAppetite}
                    onChange={(e) => setEditProfileForm({ ...editProfileForm, riskAppetite: e.target.value })}
                    style={{ width: "100%", padding: "9px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13.5px", background: "#fff" }}
                  >
                    <option value="Conservative">Conservative (Low Risk)</option>
                    <option value="Moderate">Moderate (Balanced)</option>
                    <option value="Aggressive">Aggressive (High Growth)</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", marginBottom: "5px", color: "#334155" }}>Investment Horizon (Years)</label>
                  <input
                    type="number"
                    value={editProfileForm.investmentHorizon}
                    onChange={(e) => setEditProfileForm({ ...editProfileForm, investmentHorizon: e.target.value })}
                    style={{ width: "100%", padding: "9px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13.5px" }}
                    placeholder="e.g. 5"
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "12.5px", fontWeight: "600", marginBottom: "5px", color: "#334155" }}>Primary Financial Goal</label>
                  <input
                    type="text"
                    value={editProfileForm.financialGoal}
                    onChange={(e) => setEditProfileForm({ ...editProfileForm, financialGoal: e.target.value })}
                    style={{ width: "100%", padding: "9px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "13.5px" }}
                    placeholder="e.g. Home purchase, Retirement"
                  />
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "10px", borderTop: "1px solid #f1f5f9", paddingTop: "14px" }}>
                <button
                  type="button"
                  onClick={() => setIsEditProfileOpen(false)}
                  style={{
                    background: "#f1f5f9",
                    border: "1px solid #cbd5e1",
                    padding: "8px 16px",
                    borderRadius: "8px",
                    cursor: "pointer",
                    fontWeight: 600,
                    color: "#475569"
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{
                    background: "#800020",
                    color: "#ffffff",
                    border: "none",
                    padding: "8px 20px",
                    borderRadius: "8px",
                    cursor: "pointer",
                    fontWeight: 700
                  }}
                >
                  Save Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isTransactionOpen && (
        <AddTransactionModal
          isOpen={isTransactionOpen}
          onClose={() => setIsTransactionOpen(false)}
          onSave={handleSaveTransaction}
        />
      )}
    </div>
  );
}

export default Homepage;
