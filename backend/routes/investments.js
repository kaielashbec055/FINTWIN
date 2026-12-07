const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth.middleware");
const { db } = require("../config/firebase");

const COLLECTION = "investments";

/* GET ALL INVESTMENTS FOR AUTHENTICATED USER */
router.get("/", auth, async (req, res) => {
  try {
    const snapshot = await db
      .collection(COLLECTION)
      .where("userId", "==", req.user.id)
      .get();

    const investments = snapshot.docs
      .map((doc) => ({ id: doc.id, ...doc.data() }))
      .sort((a, b) => new Date(b.createdAt || b.date || 0) - new Date(a.createdAt || a.date || 0));

    res.json({ investments });
  } catch (err) {
    console.error("Fetch investments error:", err);
    res.status(500).json({ msg: "Server error fetching investments" });
  }
});

/* CREATE NEW INVESTMENT RECORD */
router.post("/", auth, async (req, res) => {
  try {
    const {
      name,
      category,
      institution,
      investmentType,
      investedAmount,
      currentValue,
      date,
      frequency,
      sipAmount,
      units,
      purchasePrice,
      currentPrice,
      maturityDate,
      risk,
      cagr,
      notes,
      valuationType
    } = req.body;

    if (!name || !category) {
      return res.status(400).json({ msg: "Investment product name and category are required" });
    }

    const invested = Number(investedAmount) || 0;
    const current = currentValue !== undefined && currentValue !== "" ? (Number(currentValue) || 0) : invested;
    const startDate = date || new Date().toISOString().split("T")[0];

    const newInvestment = {
      userId: req.user.id,
      name: String(name).trim(),
      category: String(category).trim(),
      institution: institution ? String(institution).trim() : "Direct",
      investmentType: investmentType || "Lump Sum",
      investedAmount: invested,
      currentValue: current,
      date: startDate,
      frequency: frequency || "One-time",
      sipAmount: Number(sipAmount) || 0,
      units: units !== undefined && units !== "" ? Number(units) : null,
      purchasePrice: purchasePrice !== undefined && purchasePrice !== "" ? Number(purchasePrice) : null,
      currentPrice: currentPrice !== undefined && currentPrice !== "" ? Number(currentPrice) : null,
      maturityDate: maturityDate || "",
      risk: risk || "moderate",
      cagr: cagr !== undefined && cagr !== "" ? Number(cagr) : null,
      notes: notes ? String(notes).trim() : "",
      valuationType: valuationType || "Manual / Last Updated",
      contributions: [
        {
          amount: invested,
          date: startDate,
          type: investmentType === "SIP" ? "Initial SIP" : "Initial Investment"
        }
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const docRef = await db.collection(COLLECTION).add(newInvestment);
    res.status(201).json({
      msg: "Investment saved successfully",
      investment: { id: docRef.id, ...newInvestment }
    });
  } catch (err) {
    console.error("Create investment error:", err);
    res.status(500).json({ msg: "Server error saving investment" });
  }
});

/* UPDATE EXISTING INVESTMENT RECORD (OR ADD FUNDS) */
router.put("/:id", auth, async (req, res) => {
  try {
    const docRef = db.collection(COLLECTION).doc(req.params.id);
    const doc = await docRef.get();

    if (!doc.exists) {
      return res.status(404).json({ msg: "Investment holding not found" });
    }
    if (doc.data().userId !== req.user.id) {
      return res.status(403).json({ msg: "Unauthorized access to investment record" });
    }

    const existing = doc.data();
    const {
      name,
      category,
      institution,
      investmentType,
      investedAmount,
      currentValue,
      date,
      frequency,
      sipAmount,
      units,
      purchasePrice,
      currentPrice,
      maturityDate,
      risk,
      cagr,
      notes,
      valuationType,
      addContributionAmount
    } = req.body;

    let nextInvested = investedAmount !== undefined ? (Number(investedAmount) || 0) : existing.investedAmount;
    let nextCurrent = currentValue !== undefined ? (Number(currentValue) || 0) : existing.currentValue;
    let nextContributions = Array.isArray(existing.contributions) ? [...existing.contributions] : [];

    if (addContributionAmount && Number(addContributionAmount) > 0) {
      const topUp = Number(addContributionAmount);
      nextInvested = Number(existing.investedAmount || 0) + topUp;
      nextCurrent = Number(existing.currentValue || 0) + topUp;
      nextContributions.push({
        amount: topUp,
        date: new Date().toISOString().split("T")[0],
        type: "Contribution / Top-up"
      });
    }

    const updatedFields = {
      name: name !== undefined ? String(name).trim() : existing.name,
      category: category !== undefined ? String(category).trim() : existing.category,
      institution: institution !== undefined ? String(institution).trim() : existing.institution,
      investmentType: investmentType !== undefined ? investmentType : existing.investmentType,
      investedAmount: nextInvested,
      currentValue: nextCurrent,
      date: date !== undefined ? date : existing.date,
      frequency: frequency !== undefined ? frequency : existing.frequency,
      sipAmount: sipAmount !== undefined ? (Number(sipAmount) || 0) : existing.sipAmount,
      units: units !== undefined ? (units === "" || units === null ? null : Number(units)) : existing.units,
      purchasePrice: purchasePrice !== undefined ? (purchasePrice === "" || purchasePrice === null ? null : Number(purchasePrice)) : existing.purchasePrice,
      currentPrice: currentPrice !== undefined ? (currentPrice === "" || currentPrice === null ? null : Number(currentPrice)) : existing.currentPrice,
      maturityDate: maturityDate !== undefined ? maturityDate : existing.maturityDate,
      risk: risk !== undefined ? risk : existing.risk,
      cagr: cagr !== undefined ? (cagr === "" || cagr === null ? null : Number(cagr)) : existing.cagr,
      notes: notes !== undefined ? String(notes).trim() : existing.notes,
      valuationType: valuationType !== undefined ? valuationType : existing.valuationType,
      contributions: nextContributions,
      updatedAt: new Date().toISOString()
    };

    await docRef.update(updatedFields);
    res.json({
      msg: "Investment updated successfully",
      investment: { id: doc.id, userId: req.user.id, createdAt: existing.createdAt, ...updatedFields }
    });
  } catch (err) {
    console.error("Update investment error:", err);
    res.status(500).json({ msg: "Server error updating investment" });
  }
});

/* DELETE INVESTMENT RECORD */
router.delete("/:id", auth, async (req, res) => {
  try {
    const docRef = db.collection(COLLECTION).doc(req.params.id);
    const doc = await docRef.get();

    if (!doc.exists) {
      return res.status(404).json({ msg: "Investment holding not found" });
    }
    if (doc.data().userId !== req.user.id) {
      return res.status(403).json({ msg: "Unauthorized access to investment record" });
    }

    await docRef.delete();
    res.json({ msg: "Investment deleted successfully", id: req.params.id });
  } catch (err) {
    console.error("Delete investment error:", err);
    res.status(500).json({ msg: "Server error deleting investment" });
  }
});

module.exports = router;
