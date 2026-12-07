const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth.middleware");
const { db } = require("../config/firebase");

const COLLECTION = "budgets";

const DEFAULT_CATEGORIES = [
  "Food",
  "Transportation",
  "Shopping",
  "Entertainment",
  "Bills and Utilities",
  "Healthcare",
  "Education",
  "Others"
];

function buildEmptyCategoryLimits() {
  return DEFAULT_CATEGORIES.reduce((acc, cat) => {
    acc[cat] = 0;
    return acc;
  }, {});
}

function getCurrentMonthKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function isValidMonthKey(month) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(month || ""));
}

/* GET MONTHLY BUDGET FOR AUTHENTICATED USER (OPTIONAL ?month=YYYY-MM) */
router.get("/", auth, async (req, res) => {
  try {
    const requestedMonth = isValidMonthKey(req.query.month)
      ? req.query.month
      : getCurrentMonthKey();

    const snapshot = await db
      .collection(COLLECTION)
      .where("userId", "==", req.user.id)
      .get();

    const budgets = snapshot.docs
      .map((doc) => ({ id: doc.id, ...doc.data() }))
      .sort((a, b) => (b.month || "").localeCompare(a.month || ""));

    const currentBudget =
      budgets.find((b) => b.month === requestedMonth) || {
        month: requestedMonth,
        userId: req.user.id,
        monthlyLimit: 0,
        categoryLimits: buildEmptyCategoryLimits(),
        isSaved: false
      };

    res.json({
      month: requestedMonth,
      budget: {
        ...currentBudget,
        categoryLimits: {
          ...buildEmptyCategoryLimits(),
          ...(currentBudget.categoryLimits || {})
        }
      },
      budgets
    });
  } catch (err) {
    console.error("Fetch budgets error:", err);
    res.status(500).json({ msg: "Server error fetching budgets" });
  }
});

/* SAVE OR UPDATE MONTHLY BUDGET FOR AUTHENTICATED USER */
router.put("/:month", auth, async (req, res) => {
  try {
    const { month } = req.params;
    if (!isValidMonthKey(month)) {
      return res.status(400).json({ msg: "Invalid month format. Expected YYYY-MM." });
    }

    const { monthlyLimit, categoryLimits, notes } = req.body || {};
    const parsedMonthlyLimit = Number(monthlyLimit);
    if (!Number.isFinite(parsedMonthlyLimit) || parsedMonthlyLimit < 0) {
      return res.status(400).json({ msg: "Monthly budget limit must be a non-negative number." });
    }

    const cleanCategoryLimits = buildEmptyCategoryLimits();
    if (categoryLimits && typeof categoryLimits === "object") {
      DEFAULT_CATEGORIES.forEach((cat) => {
        const val = Number(categoryLimits[cat]);
        cleanCategoryLimits[cat] = Number.isFinite(val) && val >= 0 ? val : 0;
      });
    }

    const docId = `${req.user.id}_${month}`;
    const docRef = db.collection(COLLECTION).doc(docId);
    const existing = await docRef.get();

    if (existing.exists && existing.data().userId !== req.user.id) {
      return res.status(403).json({ msg: "Unauthorized" });
    }

    const nowIso = new Date().toISOString();
    const record = {
      userId: req.user.id,
      month,
      monthlyLimit: parsedMonthlyLimit,
      categoryLimits: cleanCategoryLimits,
      notes: typeof notes === "string" ? notes.trim() : "",
      isSaved: true,
      createdAt: existing.exists ? existing.data().createdAt : nowIso,
      updatedAt: nowIso
    };

    await docRef.set(record);
    res.json({ msg: "Budget saved", budget: { id: docId, ...record } });
  } catch (err) {
    console.error("Save budget error:", err);
    res.status(500).json({ msg: "Server error saving budget" });
  }
});

module.exports = router;
module.exports.DEFAULT_CATEGORIES = DEFAULT_CATEGORIES;
