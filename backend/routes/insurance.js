const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth.middleware");
const { db } = require("../config/firebase");

const COLLECTION = "insurance_policies";

function computeAnnualPremium(premiumAmount, paymentFrequency) {
  const amt = Number(premiumAmount) || 0;
  const freq = String(paymentFrequency || "Yearly").toLowerCase();
  if (freq.includes("month")) return amt * 12;
  if (freq.includes("quarter")) return amt * 4;
  if (freq.includes("half")) return amt * 2;
  return amt;
}

function computePolicyStatus(policy) {
  if (policy.status === "Lapsed" || policy.status === "Cancelled") return policy.status;
  if (policy.status === "Expired") return "Expired";
  const targetDateStr = policy.nextRenewalDate || policy.expiryDate;
  if (targetDateStr) {
    const now = new Date();
    const renewal = new Date(targetDateStr);
    if (!isNaN(renewal.getTime())) {
      const diffDays = Math.ceil((renewal - now) / (1000 * 60 * 60 * 24));
      if (diffDays < 0) return "Expired";
      if (diffDays <= 30) return "Expiring Soon";
    }
  }
  return policy.status === "Expiring Soon" || policy.status === "Renewal Due" ? "Expiring Soon" : "Active";
}

function formatPolicyResponse(doc) {
  const data = doc.data();
  const annualEquiv = data.premiumAmount !== undefined
    ? computeAnnualPremium(data.premiumAmount, data.paymentFrequency)
    : (Number(data.annualPremium) || 0);
  return {
    id: doc.id,
    ...data,
    annualPremium: annualEquiv,
    status: computePolicyStatus(data)
  };
}

/* GET ALL INSURANCE POLICIES FOR AUTHENTICATED USER */
router.get("/", auth, async (req, res) => {
  try {
    const snapshot = await db
      .collection(COLLECTION)
      .where("userId", "==", req.user.id)
      .get();

    const policies = snapshot.docs
      .map(formatPolicyResponse)
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    res.json({ policies });
  } catch (err) {
    console.error("Fetch insurance policies error:", err);
    res.status(500).json({ msg: "Server error fetching insurance policies" });
  }
});

/* CREATE NEW INSURANCE POLICY */
router.post("/", auth, async (req, res) => {
  try {
    const {
      category,
      provider,
      policyName,
      policyNumber,
      policyholderName,
      insuredMembers,
      status,
      coverageAmount,
      premiumAmount,
      annualPremium,
      paymentFrequency,
      startDate,
      nextRenewalDate,
      expiryDate,
      nomineeDetails,
      notes,
      documentUrl,
      categoryDetails
    } = req.body;

    if (!category || !provider || !policyName) {
      return res.status(400).json({ msg: "Category, insurance company, and policy name are required" });
    }

    const freq = paymentFrequency || "Yearly";
    const rawPremium = premiumAmount !== undefined && premiumAmount !== "" ? Number(premiumAmount) : (Number(annualPremium) || 0);
    const annualized = paymentFrequency ? computeAnnualPremium(rawPremium, freq) : (Number(annualPremium) || rawPremium);

    const newPolicy = {
      userId: req.user.id,
      category: String(category).trim(),
      provider: String(provider).trim(),
      policyName: String(policyName).trim(),
      policyNumber: policyNumber ? String(policyNumber).trim() : "",
      policyholderName: policyholderName ? String(policyholderName).trim() : "",
      insuredMembers: insuredMembers ? String(insuredMembers).trim() : "",
      status: status || "Active",
      coverageAmount: Number(coverageAmount) || 0,
      premiumAmount: rawPremium,
      paymentFrequency: freq,
      annualPremium: annualized,
      startDate: startDate || "",
      nextRenewalDate: nextRenewalDate || expiryDate || "",
      expiryDate: expiryDate || nextRenewalDate || "",
      nomineeDetails: nomineeDetails ? String(nomineeDetails).trim() : "",
      notes: notes ? String(notes).trim() : "",
      documentUrl: documentUrl ? String(documentUrl).trim() : "",
      categoryDetails: categoryDetails && typeof categoryDetails === "object" ? categoryDetails : {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    newPolicy.status = computePolicyStatus(newPolicy);
    const docRef = await db.collection(COLLECTION).add(newPolicy);

    res.status(201).json({
      msg: "Insurance policy saved successfully",
      policy: { id: docRef.id, ...newPolicy }
    });
  } catch (err) {
    console.error("Create insurance policy error:", err);
    res.status(500).json({ msg: "Server error saving insurance policy" });
  }
});

/* UPDATE EXISTING INSURANCE POLICY */
router.put("/:id", auth, async (req, res) => {
  try {
    const docRef = db.collection(COLLECTION).doc(req.params.id);
    const doc = await docRef.get();

    if (!doc.exists) {
      return res.status(404).json({ msg: "Insurance policy not found" });
    }
    if (doc.data().userId !== req.user.id) {
      return res.status(403).json({ msg: "Unauthorized access to insurance policy" });
    }

    const existing = doc.data();
    const {
      category,
      provider,
      policyName,
      policyNumber,
      policyholderName,
      insuredMembers,
      status,
      coverageAmount,
      premiumAmount,
      annualPremium,
      paymentFrequency,
      startDate,
      nextRenewalDate,
      expiryDate,
      nomineeDetails,
      notes,
      documentUrl,
      categoryDetails
    } = req.body;

    const nextFreq = paymentFrequency !== undefined ? paymentFrequency : (existing.paymentFrequency || "Yearly");
    const nextRawPremium = premiumAmount !== undefined
      ? (Number(premiumAmount) || 0)
      : (annualPremium !== undefined ? (Number(annualPremium) || 0) : (existing.premiumAmount ?? existing.annualPremium ?? 0));
    const nextAnnual = paymentFrequency !== undefined || premiumAmount !== undefined
      ? computeAnnualPremium(nextRawPremium, nextFreq)
      : (annualPremium !== undefined ? (Number(annualPremium) || 0) : existing.annualPremium);

    const updatedFields = {
      category: category !== undefined ? String(category).trim() : existing.category,
      provider: provider !== undefined ? String(provider).trim() : existing.provider,
      policyName: policyName !== undefined ? String(policyName).trim() : existing.policyName,
      policyNumber: policyNumber !== undefined ? String(policyNumber).trim() : (existing.policyNumber || ""),
      policyholderName: policyholderName !== undefined ? String(policyholderName).trim() : (existing.policyholderName || ""),
      insuredMembers: insuredMembers !== undefined ? String(insuredMembers).trim() : (existing.insuredMembers || ""),
      coverageAmount: coverageAmount !== undefined ? (Number(coverageAmount) || 0) : existing.coverageAmount,
      premiumAmount: nextRawPremium,
      paymentFrequency: nextFreq,
      annualPremium: nextAnnual,
      startDate: startDate !== undefined ? startDate : (existing.startDate || ""),
      nextRenewalDate: nextRenewalDate !== undefined ? nextRenewalDate : (existing.nextRenewalDate || ""),
      expiryDate: expiryDate !== undefined ? expiryDate : (existing.expiryDate || ""),
      nomineeDetails: nomineeDetails !== undefined ? String(nomineeDetails).trim() : (existing.nomineeDetails || ""),
      notes: notes !== undefined ? String(notes).trim() : (existing.notes || ""),
      documentUrl: documentUrl !== undefined ? String(documentUrl).trim() : (existing.documentUrl || ""),
      categoryDetails: categoryDetails !== undefined ? categoryDetails : (existing.categoryDetails || {}),
      status: status || existing.status || "Active",
      updatedAt: new Date().toISOString()
    };

    updatedFields.status = computePolicyStatus(updatedFields);
    await docRef.update(updatedFields);

    res.json({
      msg: "Insurance policy updated successfully",
      policy: { id: doc.id, userId: req.user.id, createdAt: existing.createdAt, ...updatedFields }
    });
  } catch (err) {
    console.error("Update insurance policy error:", err);
    res.status(500).json({ msg: "Server error updating insurance policy" });
  }
});

/* DELETE INSURANCE POLICY */
router.delete("/:id", auth, async (req, res) => {
  try {
    const docRef = db.collection(COLLECTION).doc(req.params.id);
    const doc = await docRef.get();

    if (!doc.exists) {
      return res.status(404).json({ msg: "Insurance policy not found" });
    }
    if (doc.data().userId !== req.user.id) {
      return res.status(403).json({ msg: "Unauthorized access to insurance policy" });
    }

    await docRef.delete();
    res.json({ msg: "Insurance policy deleted successfully", id: req.params.id });
  } catch (err) {
    console.error("Delete insurance policy error:", err);
    res.status(500).json({ msg: "Server error deleting insurance policy" });
  }
});

module.exports = router;
