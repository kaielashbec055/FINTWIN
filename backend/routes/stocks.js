const express = require("express");
const router = express.Router();
const { getDailyStocks, refreshDailyStocks } = require("../services/stockService");

/* GET DAILY STOCK LISTING (AUTO-UPDATED ONCE PER DAY - PUBLIC READ-ONLY MARKET DATA) */
router.get("/", async (req, res) => {
  try {
    const bundle = await getDailyStocks();
    res.json(bundle);
  } catch (err) {
    console.error("Stocks fetch error:", err);
    res.status(500).json({ msg: "Unable to load daily stocks data" });
  }
});

/* FORCE REFRESH TODAY'S DAILY MARKET SNAPSHOT */
router.post("/refresh", async (req, res) => {
  try {
    const bundle = await refreshDailyStocks();
    res.json(bundle);
  } catch (err) {
    console.error("Stocks refresh error:", err);
    res.status(500).json({ msg: "Unable to refresh stock prices" });
  }
});

/* GET SINGLE STOCK DETAILS BY SYMBOL */
router.get("/:symbol", async (req, res) => {
  try {
    const bundle = await getDailyStocks();
    const sym = String(req.params.symbol || "").toUpperCase();
    const stock = bundle.stocks.find(
      (s) => s.symbol.toUpperCase() === sym || s.displaySymbol.toUpperCase() === sym
    );
    if (!stock) {
      return res.status(404).json({ msg: "Stock symbol not found" });
    }
    res.json({
      stock,
      cacheDate: bundle.cacheDate,
      updatedAt: bundle.updatedAt
    });
  } catch (err) {
    console.error("Single stock lookup error:", err);
    res.status(500).json({ msg: "Server error loading stock details" });
  }
});

module.exports = router;
