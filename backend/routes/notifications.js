const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth.middleware");
const { db } = require("../config/firebase");

const COLLECTION = "notifications";

/* GET ALL PERSISTENT NOTIFICATIONS FOR AUTHENTICATED USER */
router.get("/", auth, async (req, res) => {
  try {
    const snapshot = await db
      .collection(COLLECTION)
      .where("userId", "==", req.user.id)
      .get();

    const notifications = snapshot.docs
      .map((doc) => ({ id: doc.id, ...doc.data() }))
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    const unreadCount = notifications.filter((n) => !n.read).length;
    res.json({ notifications, unreadCount });
  } catch (err) {
    console.error("Fetch notifications error:", err);
    res.status(500).json({ msg: "Server error fetching notifications" });
  }
});

/* GENERATE & PERSIST DEDUPLICATED EVENT NOTIFICATIONS FROM REAL USER FINANCIAL DATA */
router.post("/sync", auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { investments = [], goals = [], loans = [], budgetAlerts = [] } = req.body || {};

    // Fetch existing user notifications to prevent duplicates
    const existingSnap = await db
      .collection(COLLECTION)
      .where("userId", "==", userId)
      .get();

    const existingEventKeys = new Set();
    existingSnap.docs.forEach((doc) => {
      const data = doc.data();
      if (data.eventKey) existingEventKeys.add(data.eventKey);
    });

    // Fetch user's real insurance policies directly from Firestore
    const insSnap = await db
      .collection("insurance_policies")
      .where("userId", "==", userId)
      .get();
    const policies = insSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

    const now = new Date();
    const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const candidateEvents = [];

    // 1. Insurance Renewal & Expiry Reminders
    policies.forEach((policy) => {
      if (!policy.nextRenewalDate) return;
      const renewalDate = new Date(policy.nextRenewalDate);
      if (isNaN(renewalDate.getTime())) return;
      const diffDays = Math.ceil((renewalDate - now) / (1000 * 60 * 60 * 24));

      if (diffDays <= 30 && diffDays >= 0) {
        candidateEvents.push({
          eventKey: `ins_renewal_${policy.id}_${policy.nextRenewalDate}`,
          type: "reminder",
          category: "Payment Reminders",
          status: "Renewal Due",
          title: "Insurance Renewal Reminder",
          description: `${policy.provider} — ${policy.policyName} renewal is due on ${renewalDate.toLocaleDateString("en-IN")} (in ${diffDays} day${diffDays === 1 ? "" : "s"}).`,
          targetSection: "insurance",
          isDemo: false,
          createdAt: now.toISOString()
        });
      } else if (diffDays < 0) {
        candidateEvents.push({
          eventKey: `ins_expired_${policy.id}_${policy.nextRenewalDate}`,
          type: "warning",
          category: "Payment Reminders",
          status: "Expired",
          title: "Insurance Policy Expired",
          description: `${policy.provider} — ${policy.policyName} expired on ${renewalDate.toLocaleDateString("en-IN")}. Renew to stay protected.`,
          targetSection: "insurance",
          isDemo: false,
          createdAt: now.toISOString()
        });
      }
    });

    // 2. Active Investments / SIP Execution Events
    if (Array.isArray(investments)) {
      investments.slice(0, 5).forEach((inv) => {
        if (!inv || !inv.name) return;
        const amt = Number(inv.investedAmount) || 0;
        if (amt <= 0) return;
        const isSipOrFund = inv.category === "mutual_funds" || /sip|fund|nifty|flexi/i.test(inv.name);
        if (isSipOrFund) {
          candidateEvents.push({
            eventKey: `sip_active_${inv.id || inv.name}_${monthKey}`,
            type: "success",
            category: "Financial Updates",
            status: "Executed",
            title: "SIP Executed Successfully",
            description: `₹${amt.toLocaleString("en-IN")} tracked in ${inv.name} (${inv.institution || "Portfolio"}).`,
            targetSection: "investments",
            isDemo: false,
            createdAt: now.toISOString()
          });
        }
      });
    }

    // 3. Goal & Emergency Fund Milestones
    if (Array.isArray(goals)) {
      goals.forEach((goal) => {
        if (!goal || !goal.title) return;
        const target = Number(goal.targetAmount) || 0;
        const saved = Number(goal.savedAmount) || 0;
        if (target <= 0) return;
        const pct = Math.min(100, Math.round((saved / target) * 100));

        if (pct >= 75) {
          const milestoneTier = pct >= 100 ? 100 : 75;
          candidateEvents.push({
            eventKey: `goal_milestone_${goal.id || goal.title}_${milestoneTier}`,
            type: "success",
            category: "Financial Updates",
            status: `${pct}% Reached`,
            title: "Goal Milestone Reached",
            description: `${goal.title}: ₹${saved.toLocaleString("en-IN")} saved of ₹${target.toLocaleString("en-IN")} (${pct}% complete).`,
            targetSection: "goals",
            isDemo: false,
            createdAt: now.toISOString()
          });
        } else if (/emergency/i.test(goal.title) && pct < 50) {
          candidateEvents.push({
            eventKey: `emergency_fund_alert_${goal.id || "default"}_${monthKey}`,
            type: "warning",
            category: "Budget Alerts",
            status: "Low Buffer",
            title: "Emergency Fund Attention Needed",
            description: `${goal.title} is at ${pct}% (₹${saved.toLocaleString("en-IN")} / ₹${target.toLocaleString("en-IN")}). Consider topping up your safety net.`,
            targetSection: "goals",
            isDemo: false,
            createdAt: now.toISOString()
          });
        }
      });
    }

    // 4. Active Loan EMI Summary Reminder
    if (Array.isArray(loans) && loans.length > 0) {
      const totalEmi = loans.reduce((s, l) => s + (Number(l?.emi) || 0), 0);
      if (totalEmi > 0) {
        candidateEvents.push({
          eventKey: `loan_emi_summary_${monthKey}_${loans.length}`,
          type: "reminder",
          category: "Payment Reminders",
          status: "Monthly EMI",
          title: "Monthly Loan EMI Overview",
          description: `${loans.length} active loan${loans.length > 1 ? "s" : ""} totaling ₹${totalEmi.toLocaleString("en-IN")}/month EMI.`,
          targetSection: "loans",
          isDemo: false,
          createdAt: now.toISOString()
        });
      }
    }

    // 5. Real Budget Category Threshold Alerts (passed from user's budget engine)
    if (Array.isArray(budgetAlerts)) {
      budgetAlerts.forEach((alertItem) => {
        if (!alertItem || !alertItem.eventKey || !alertItem.title) return;
        candidateEvents.push({
          eventKey: alertItem.eventKey,
          type: alertItem.type || "warning",
          category: alertItem.category || "Budget Alerts",
          status: alertItem.status || "Budget Alert",
          title: alertItem.title,
          description: alertItem.description || "",
          targetSection: "budget",
          isDemo: false,
          createdAt: now.toISOString()
        });
      });
    }

    // Insert only brand-new deduplicated notifications
    const batch = db.batch();
    let addedCount = 0;
    candidateEvents.forEach((evt) => {
      if (!existingEventKeys.has(evt.eventKey)) {
        const ref = db.collection(COLLECTION).doc();
        batch.set(ref, {
          userId,
          ...evt,
          read: false
        });
        addedCount++;
      }
    });

    if (addedCount > 0) {
      await batch.commit();
    }

    const updatedSnap = await db
      .collection(COLLECTION)
      .where("userId", "==", userId)
      .get();

    const notifications = updatedSnap.docs
      .map((doc) => ({ id: doc.id, ...doc.data() }))
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    const unreadCount = notifications.filter((n) => !n.read).length;
    res.json({ notifications, unreadCount });
  } catch (err) {
    console.error("Sync notifications error:", err);
    res.status(500).json({ msg: "Server error syncing notifications" });
  }
});

/* MARK SINGLE NOTIFICATION AS READ */
router.put("/:id/read", auth, async (req, res) => {
  try {
    const docRef = db.collection(COLLECTION).doc(req.params.id);
    const doc = await docRef.get();
    if (!doc.exists) {
      return res.status(404).json({ msg: "Notification not found" });
    }
    if (doc.data().userId !== req.user.id) {
      return res.status(403).json({ msg: "Unauthorized" });
    }

    await docRef.update({ read: true, readAt: new Date().toISOString() });
    res.json({ msg: "Notification marked as read", id: req.params.id });
  } catch (err) {
    console.error("Mark notification read error:", err);
    res.status(500).json({ msg: "Server error updating notification" });
  }
});

/* MARK ALL USER NOTIFICATIONS AS READ */
router.put("/read-all", auth, async (req, res) => {
  try {
    const snapshot = await db
      .collection(COLLECTION)
      .where("userId", "==", req.user.id)
      .where("read", "==", false)
      .get();

    const batch = db.batch();
    const readAt = new Date().toISOString();
    snapshot.docs.forEach((doc) => {
      batch.update(doc.ref, { read: true, readAt });
    });

    if (!snapshot.empty) {
      await batch.commit();
    }
    res.json({ msg: "All notifications marked as read", updated: snapshot.size });
  } catch (err) {
    console.error("Mark all notifications read error:", err);
    res.status(500).json({ msg: "Server error marking notifications read" });
  }
});

/* CREATE A REAL USER NOTIFICATION (WITH OPTIONAL eventKey DEDUPLICATION) */
router.post("/", auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      title,
      description,
      category = "Transaction Notifications",
      type = "info",
      status = "",
      targetSection = "dashboard",
      targetAnchor = "",
      eventKey
    } = req.body || {};

    if (!title || !description) {
      return res.status(400).json({ msg: "Notification title and description are required." });
    }

    if (eventKey) {
      const dupSnap = await db
        .collection(COLLECTION)
        .where("userId", "==", userId)
        .where("eventKey", "==", String(eventKey))
        .get();
      if (!dupSnap.empty) {
        const existing = dupSnap.docs[0];
        return res.json({ notification: { id: existing.id, ...existing.data() }, deduplicated: true });
      }
    }

    const record = {
      userId,
      title: String(title).trim(),
      description: String(description).trim(),
      category: String(category).trim(),
      type: String(type).trim(),
      status: String(status).trim(),
      targetSection: String(targetSection).trim(),
      targetAnchor: String(targetAnchor).trim(),
      eventKey: eventKey ? String(eventKey) : null,
      isDemo: false,
      read: false,
      createdAt: new Date().toISOString()
    };

    const ref = await db.collection(COLLECTION).add(record);
    res.status(201).json({ notification: { id: ref.id, ...record } });
  } catch (err) {
    console.error("Create notification error:", err);
    res.status(500).json({ msg: "Server error creating notification" });
  }
});

/* DELETE A SINGLE USER NOTIFICATION */
router.delete("/:id", auth, async (req, res) => {
  try {
    const docRef = db.collection(COLLECTION).doc(req.params.id);
    const doc = await docRef.get();
    if (!doc.exists) {
      return res.status(404).json({ msg: "Notification not found" });
    }
    if (doc.data().userId !== req.user.id) {
      return res.status(403).json({ msg: "Unauthorized" });
    }

    await docRef.delete();
    res.json({ msg: "Notification deleted", id: req.params.id });
  } catch (err) {
    console.error("Delete notification error:", err);
    res.status(500).json({ msg: "Server error deleting notification" });
  }
});

module.exports = router;
