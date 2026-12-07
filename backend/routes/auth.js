const express = require("express");
const router = express.Router();
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const auth = require("../middleware/auth.middleware");

// FIXED: Pull both admin utilities and db from your centralized config file
const { admin, db } = require("../config/firebase");

/* REGISTER */
router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const usersRef = db.collection("users");

    const snapshot = await usersRef.where("email", "==", email).limit(1).get();

    if (!snapshot.empty) {
      return res.status(400).json({
        msg: "User already exists"
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUserRef = await usersRef.add({
      name,
      email,
      password: hashedPassword,
      createdAt: admin.firestore.FieldValue.serverTimestamp(), // FIXED: Uses tracking timestamp correctly now
      profileCompleted: false
    });

    const payload = {
      user: {
        id: newUserRef.id
      }
    };

    jwt.sign(
      payload,
      process.env.JWT_SECRET || "default_jwt_secret",
      { expiresIn: "1d" },
      (err, token) => {
        if (err) throw err;
        res.json({
          token,
          user: {
            id: newUserRef.id,
            name,
            email
          }
        });
      }
    );

  } catch (err) {
    console.error(err);
    res.status(500).json({
      msg: "Server error"
    });
  }
});

/* LOGIN */
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const usersRef = db.collection("users");

    const snapshot = await usersRef.where("email", "==", email).limit(1).get();

    if (snapshot.empty) {
      return res.status(400).json({
        msg: "Invalid credentials"
      });
    }

    const userDoc = snapshot.docs[0]; // FIXED: Mapped properly to pull element from doc array list
    const user = userDoc.data();
    const userId = userDoc.id;

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(400).json({
        msg: "Invalid credentials"
      });
    }

    const payload = {
      user: {
        id: userId
      }
    };

    jwt.sign(
      payload,
      process.env.JWT_SECRET || "default_jwt_secret",
      { expiresIn: "1d" },
      (err, token) => {
        if (err) throw err;

        res.json({
          token,
          user: {
            id: userId,
            name: user.name,
            email: user.email,
            age: user.age,
            phone: user.phone,
            occupation: user.occupation,
            employmentType: user.employmentType,
            city: user.city,
            dependents: user.dependents,
            monthlyIncome: user.monthlyIncome,
            monthlyExpenses: user.monthlyExpenses,
            riskTolerance: user.riskTolerance,
            investmentTimeline: user.investmentTimeline,
            financialGoals: user.financialGoals,
            preferredLanguage: user.preferredLanguage || user.language || "",
            profileCompleted: user.profileCompleted || false
          }
        });
      }
    );

  } catch (err) {
    console.error(err);
    res.status(500).json({
      msg: "Server error"
    });
  }
});

/* GET CURRENT AUTHENTICATED USER (used by OAuth callback & session restore) */
router.get("/me", auth, async (req, res) => {
  try {
    const userDoc = await db.collection("users").doc(req.user.id).get();
    if (!userDoc.exists) {
      return res.status(404).json({ msg: "User not found" });
    }

    const user = userDoc.data();
    const profileSnap = await db.collection("profiles").where("userId", "==", req.user.id).limit(1).get();
    const profileData = profileSnap.empty ? {} : profileSnap.docs[0].data();

    res.json({
      user: {
        id: userDoc.id,
        name: profileData.name || user.name || "",
        email: user.email || "",
        age: profileData.age || user.age || "",
        phone: profileData.phone || user.phone || "",
        occupation: profileData.occupation || user.occupation || "",
        employmentType: profileData.employmentType || user.employmentType || "",
        city: profileData.city || user.city || "",
        dependents: profileData.dependents || user.dependents || "",
        monthlyIncome: profileData.monthlyIncome || user.monthlyIncome || "",
        monthlyExpenses: profileData.monthlyExpenses || user.monthlyExpenses || "",
        riskTolerance: profileData.riskTolerance || user.riskTolerance || "",
        investmentTimeline: profileData.investmentTimeline || user.investmentTimeline || "",
        financialGoals: profileData.financialGoals || user.financialGoals || "",
        preferredLanguage: profileData.preferredLanguage || user.preferredLanguage || user.language || "",
        profileCompleted: Boolean(profileData.profileCompleted || user.profileCompleted)
      }
    });
  } catch (err) {
    console.error("Failed to load authenticated user:", err);
    res.status(500).json({ msg: "Server error" });
  }
});

module.exports = router;
