const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth.middleware");

// FIXED: Pull both admin utilities and db from your centralized config file
const { admin, db } = require("../config/firebase");
const { validateFinancialValues, buildFinancialProfileWithProvenance } = require("../financialValidator");

/* GET USER PROFILE */
router.get("/", auth, async (req, res) => {
  try {
    const profilesRef = db.collection("profiles");
    const snapshot = await profilesRef.where("userId", "==", req.user.id).limit(1).get();

    if (snapshot.empty) {
      return res.status(404).json({ msg: "Profile not found" });
    }

    const profileDoc = snapshot.docs[0];
    res.json({ id: profileDoc.id, ...profileDoc.data() });
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: "Server error" });
  }
});

/* SAVE INITIAL USER PROFILE */
router.post("/", auth, async (req, res) => {
  try {
    const profilesRef = db.collection("profiles");
    const snapshot = await profilesRef.where("userId", "==", req.user.id).limit(1).get();

    if (!snapshot.empty) {
      return res.status(400).json({ msg: "Profile already exists" });
    }

    const validation = validateFinancialValues(req.body.monthlyIncome, req.body.monthlyExpenses);

    const profileData = {
      userId: req.user.id,
      assets: [], // Set default empty asset array wrapper to support UI table components
      ...req.body,
      isSuspicious: validation.isSuspicious,
      suspiciousReason: validation.suspiciousReason || null,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    };

    const newProfileRef = await profilesRef.add(profileData);
    
    // Toggle profile completed tracking boolean indicator status flag on the parent user block
    await db.collection("users").doc(req.user.id).update({ profileCompleted: true });

    res.json({ msg: "Profile saved", profile: { id: newProfileRef.id, ...profileData } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: "Server error" });
  }
});

/* ADD NEW ASSET RECORD ENTRY PIPELINE MATRIX */
router.post("/assets", auth, async (req, res) => {
  try {
    const { name, type, value, institution, isLeveragable } = req.body;

    if (!name || !type) {
      return res.status(400).json({ msg: "Name and Type properties are required" });
    }

    const profilesRef = db.collection("profiles");
    const snapshot = await profilesRef.where("userId", "==", req.user.id).limit(1).get();

    if (snapshot.empty) {
      return res.status(404).json({ msg: "Profile must be initialized first before adding assets" });
    }

    const profileDoc = snapshot.docs[0];
    const profileId = profileDoc.id;

    // Build the structural data dictionary mapped specifically to your Assets form fields
    const newAsset = {
      name,
      type,
      value: Number(value) || 0,
      institution: institution || "",
      isLeveragable: isLeveragable !== false, // Defaults to true if parameter is absent
      createdAt: new Date().toISOString()
    };

    // Use arrayUnion utility to atomically append a dictionary directly inside the array list field
    await profilesRef.doc(profileId).update({
      assets: admin.firestore.FieldValue.arrayUnion(newAsset)
    });

    // Extract freshly updated profile properties snapshot state block data
    const updatedDoc = await profilesRef.doc(profileId).get();
    const updatedData = updatedDoc.data();

    // Respond back using the refreshed asset collection state block context array
    res.json({ msg: "Asset linked successfully", assets: updatedData.assets || [] });
  } catch (err) {
    console.error("Asset Appending Server Failure:", err);
    res.status(500).json({ msg: "Server error handling asset addition" });
  }
});

/* UPDATE EXISTING ASSET RECORD BY INDEX */
router.put("/assets/:index", auth, async (req, res) => {
  try {
    const assetIndex = parseInt(req.params.index, 10);
    const { name, type, value, institution, isLeveragable } = req.body;

    if (isNaN(assetIndex) || assetIndex < 0) {
      return res.status(400).json({ msg: "Invalid asset index" });
    }
    if (!name || !type) {
      return res.status(400).json({ msg: "Name and Type properties are required" });
    }

    const profilesRef = db.collection("profiles");
    const snapshot = await profilesRef.where("userId", "==", req.user.id).limit(1).get();

    if (snapshot.empty) {
      return res.status(404).json({ msg: "Profile not found" });
    }

    const profileDoc = snapshot.docs[0];
    const profileId = profileDoc.id;
    const currentAssets = Array.isArray(profileDoc.data().assets) ? [...profileDoc.data().assets] : [];

    if (assetIndex >= currentAssets.length) {
      return res.status(404).json({ msg: "Asset record not found" });
    }

    const existing = currentAssets[assetIndex] || {};
    currentAssets[assetIndex] = {
      ...existing,
      name: String(name).trim(),
      type,
      value: Number(value) || 0,
      institution: institution ? String(institution).trim() : "",
      isLeveragable: isLeveragable !== false,
      updatedAt: new Date().toISOString()
    };

    await profilesRef.doc(profileId).update({
      assets: currentAssets,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.json({ msg: "Asset updated successfully", assets: currentAssets });
  } catch (err) {
    console.error("Asset Update Server Failure:", err);
    res.status(500).json({ msg: "Server error handling asset update" });
  }
});

/* UPDATE USER PROFILE */
router.put("/", auth, async (req, res) => {
  try {
    const profilesRef = db.collection("profiles");
    const snapshot = await profilesRef.where("userId", "==", req.user.id).limit(1).get();

    if (snapshot.empty) {
      return res.status(404).json({ msg: "Profile not found" });
    }

    const profileDoc = snapshot.docs[0];
    const profileId = profileDoc.id;

    // Remove immutable fields from payload if present
    const { userId, createdAt, assets, ...updateData } = req.body;
    const validation = validateFinancialValues(updateData.monthlyIncome, updateData.monthlyExpenses);

    await profilesRef.doc(profileId).update({
      ...updateData,
      isSuspicious: validation.isSuspicious,
      suspiciousReason: validation.suspiciousReason || null,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    const updatedDoc = await profilesRef.doc(profileId).get();
    if (updateData.preferredLanguage || updateData.language) {
      const langVal = updateData.preferredLanguage || updateData.language;
      await db.collection("users").doc(req.user.id).update({ preferredLanguage: langVal }).catch(() => {});
    }
    res.json({ msg: "Profile updated successfully", profile: { id: profileId, ...updatedDoc.data() } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: "Server error updating profile" });
  }
});

/* UPDATE USER LANGUAGE PREFERENCE */
router.put("/language", auth, async (req, res) => {
  try {
    const lang = String(req.body.preferredLanguage || req.body.language || "").trim();
    if (!lang) {
      return res.status(400).json({ msg: "Language code is required" });
    }

    const profilesRef = db.collection("profiles");
    const snapshot = await profilesRef.where("userId", "==", req.user.id).limit(1).get();

    if (!snapshot.empty) {
      await profilesRef.doc(snapshot.docs[0].id).update({
        preferredLanguage: lang,
        languageSelected: true,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });
    }

    await db.collection("users").doc(req.user.id).update({
      preferredLanguage: lang,
      languageSelected: true
    }).catch(() => {});

    res.json({ msg: "Language preference saved", preferredLanguage: lang });
  } catch (err) {
    console.error("Language update failure:", err);
    res.status(500).json({ msg: "Server error saving language preference" });
  }
});

module.exports = router;
