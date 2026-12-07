import React, { useState, useEffect } from "react";
import { fetchApi } from "../utils/apiConfig";
import { useLanguage } from "../context/LanguageContext";
import "./assets.css";

const LTV_RATIO_BY_TYPE = {
  "Gold / Jewelry": 0.75,
  "Mutual Funds / Stocks": 0.50,
  "Fixed Deposit (FD)": 0.90,
  "Real Estate / Property": 0.60
};

const Assets = ({ profile = { assets: [], properties: [], riskAppetite: "Medium Risk" }, onAssetAdded }) => {
  const { t } = useLanguage();
  const [assets, setAssets] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [viewingAsset, setViewingAsset] = useState(null); // { item, index }
  const [editingIndex, setEditingIndex] = useState(null);
  const [name, setName] = useState("");
  const [type, setType] = useState("Gold / Jewelry");
  const [value, setValue] = useState("");
  const [institution, setInstitution] = useState("");
  const [isLeveragable, setIsLeveragable] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Sync profile assets data safely with explicit fallbacks
  useEffect(() => {
    if (profile && profile.assets) {
      setAssets(profile.assets);
    } else if (profile && profile.properties) {
      setAssets(profile.properties);
    } else {
      setAssets([]);
    }
  }, [profile]);

  const getAssetLtvRatio = (assetType) => LTV_RATIO_BY_TYPE[assetType] || 0.50;

  const getAssetBorrowingPower = (item) => {
    if (!item || (item.isLeveragable === false)) return 0;
    const assetVal = Number(item.value) || 0;
    return Math.round(assetVal * getAssetLtvRatio(item.type));
  };

  // Math engines to process financial parameters dynamically
  const totalEstimatedValue = (assets || []).reduce((sum, item) => sum + (Number(item?.value) || 0), 0);

  // Dynamic LTV Multiplier calculation based on standard Indian RBI guidelines
  const totalBorrowingPower = (assets || []).reduce((sum, item) => {
    if (!item) return sum;
    if (!item.isLeveragable && item.isLeveragable !== undefined) return sum;
    return sum + (Number(item.value) || 0) * getAssetLtvRatio(item.type);
  }, 0);

  const openAddModal = () => {
    setEditingIndex(null);
    setName("");
    setType("Gold / Jewelry");
    setValue("");
    setInstitution("");
    setIsLeveragable(true);
    setShowModal(true);
  };

  const handleOpenEditFromView = () => {
    if (!viewingAsset) return;
    const { item, index } = viewingAsset;
    setEditingIndex(index);
    setType(item?.type || "Gold / Jewelry");
    setName(item?.name || "");
    setValue(item?.value !== undefined && item?.value !== null ? String(item.value) : "");
    setInstitution(item?.institution || "");
    setIsLeveragable(item?.isLeveragable !== false);
    setViewingAsset(null);
    setShowModal(true);
  };

  const handleSaveAsset = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setIsSubmitting(true);

    try {
      const token = localStorage.getItem("token");
      const assetPayload = {
        name,
        type,
        value,
        institution,
        isLeveragable
      };
      const headers = {
        "Content-Type": "application/json",
        "Authorization": token ? `Bearer ${token}` : "",
        "x-auth-token": token || ""
      };

      const isEditing = editingIndex !== null;
      const endpoint = isEditing ? `/api/profile/assets/${editingIndex}` : "/api/profile/assets";
      const response = await fetchApi(endpoint, {
        method: isEditing ? "PUT" : "POST",
        headers,
        body: JSON.stringify(assetPayload)
      });

      const data = await response.json();
      if (response.ok) {
        const updatedList = data.assets || [];
        setAssets(updatedList);
        if (onAssetAdded) onAssetAdded(updatedList);

        setEditingIndex(null);
        setName("");
        setType("Gold / Jewelry");
        setValue("");
        setInstitution("");
        setIsLeveragable(true);
        setShowModal(false);
      } else {
        alert(data.msg || "Failed to update asset portfolio parameters.");
      }
    } catch (err) {
      console.error("Network interface error:", err);
      alert("Unable to reach the server.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="properties-page-workspace">
      {/* 1. TOP HEADER SECTION */}
      <div className="properties-header-banner">
        <div className="title-block">
          <h1>{t('assets_title', 'Collateral Asset & Leverage Matrix')}</h1>
          <p className="description-text">{t('assets_subtitle', 'Log asset classes to monitor real-time security lines and borrowing capacity.')}</p>
        </div>
        <button className="add-property-action-btn" onClick={openAddModal}>
          {t('assets_add', '+ Add Asset')}
        </button>
      </div>

      {/* 2. CORE FINANCIAL SCORECARD ROW */}
      <div className="metrics-dashboard-row-grid">
        <div className="metric-card-box">
          <label>{t('assets_total_val', 'TOTAL ASSET VALUATION')}</label>
          <div className="value-display-large" style={{ color: "#1e293b" }}>
            ₹{totalEstimatedValue.toLocaleString("en-IN")}
          </div>
        </div>
        <div className="metric-card-box" style={{ borderLeft: "4px solid #2563eb" }}>
          <label style={{ color: "#2563eb", fontWeight: "600" }}>🤖 {t('assets_borrowing_power', 'AI BORROWING POWER')}</label>
          <div className="value-display-large" style={{ color: "#2563eb" }}>
            ₹{totalBorrowingPower.toLocaleString("en-IN")}
          </div>
        </div>
      </div>

      {/* 3. CORE DISPLAY DATATABLE OR EMPTY PORTAL CANVAS */}
      <div className="properties-content-main-panel">
        {!assets || assets.length === 0 ? (
          <div className="empty-state-canvas">
            <div className="empty-state-icon">🛡️</div>
            <h3>{t('assets_empty_title', 'No Assets Linked')}</h3>
            <p>Your active <span className="risk-highlight">{profile?.riskAppetite || "Medium Risk"}</span> dashboard requires collateral inputs to verify optimal lending channels.</p>
          </div>
        ) : (
          <div className="properties-table-wrapper-view">
            <table className="custom-portfolio-datatable">
              <thead>
                <tr>
                  <th>Asset Name</th>
                  <th>Classification Type</th>
                  <th>Financial Institution</th>
                  <th>Market Value</th>
                  <th>Collateral Safe?</th>
                </tr>
              </thead>
              <tbody>
                {assets.map((item, idx) => (
                  <tr
                    key={idx}
                    className="asset-clickable-row"
                    onClick={() => setViewingAsset({ item, index: idx })}
                    title="Click to view or edit asset details"
                  >
                    <td style={{ fontWeight: "500" }}>{item?.name || "Unnamed Asset"}</td>
                    <td>
                      <span style={{ padding: "4px 8px", borderRadius: "12px", fontSize: "0.75rem", backgroundColor: "#f1f5f9", fontWeight: "500", color: "#334155" }}>
                        {item?.type || "General"}
                      </span>
                    </td>
                    <td>{item?.institution || "-"}</td>
                    <td style={{ fontWeight: "600" }}>₹{Number(item?.value || 0).toLocaleString("en-IN")}</td>
                    <td>
                      <span style={{ color: item?.isLeveragable ? "#16a34a" : "#dc2626", fontWeight: "500" }}>
                        {item?.isLeveragable ? "🟢 Eligible" : "🔴 Locked"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* VIEW ASSET DETAIL MODAL (Government Schemes Viewing Style) */}
      {viewingAsset && (
        <div className="asset-view-modal-overlay" onClick={() => setViewingAsset(null)}>
          <div className="asset-view-modal" onClick={(e) => e.stopPropagation()}>
            <div className="asset-view-modal-header">
              <div>
                <span className="asset-view-tag">
                  {viewingAsset.item?.type || "General Asset"}
                </span>
                <h2 className="asset-view-title">
                  {viewingAsset.item?.name || "Unnamed Asset"}
                </h2>
                <p className="asset-view-subtitle">
                  {viewingAsset.item?.institution || "Custodian / Financial Institution Not Specified"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingAsset(null)}
                className="asset-view-close-x"
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            <div className="asset-view-modal-body">
              <div className="asset-view-section">
                <h4>💰 Valuation & Collateral Power</h4>
                <div className="asset-view-grid">
                  <div className="asset-view-stat">
                    <span>Current Market Value</span>
                    <strong>₹{Number(viewingAsset.item?.value || 0).toLocaleString("en-IN")}</strong>
                  </div>
                  <div className="asset-view-stat">
                    <span>Estimated Borrowing Power ({Math.round(getAssetLtvRatio(viewingAsset.item?.type) * 100)}% LTV)</span>
                    <strong style={{ color: "#2563eb" }}>
                      ₹{getAssetBorrowingPower(viewingAsset.item).toLocaleString("en-IN")}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="asset-view-section">
                <h4>📋 Asset Details</h4>
                <ul>
                  <li>
                    <strong>Asset Classification:</strong> {viewingAsset.item?.type || "General"}
                  </li>
                  <li>
                    <strong>Custodian / Financial Institution:</strong> {viewingAsset.item?.institution || "Not specified"}
                  </li>
                  <li>
                    <strong>Collateral Pledging Status:</strong>{" "}
                    <span style={{ color: viewingAsset.item?.isLeveragable !== false ? "#16a34a" : "#dc2626", fontWeight: 600 }}>
                      {viewingAsset.item?.isLeveragable !== false ? "🟢 Eligible for loan collateral / pledging" : "🔴 Locked (Not available for pledging)"}
                    </span>
                  </li>
                  {viewingAsset.item?.createdAt && (
                    <li>
                      <strong>Recorded On:</strong> {new Date(viewingAsset.item.createdAt).toLocaleDateString("en-IN", { year: "numeric", month: "short", day: "numeric" })}
                    </li>
                  )}
                </ul>
              </div>
            </div>

            <div className="asset-view-modal-footer">
              <button
                type="button"
                className="asset-view-btn-edit"
                onClick={handleOpenEditFromView}
              >
                ✏ Edit
              </button>

              <button
                type="button"
                className="asset-view-btn-close"
                onClick={() => setViewingAsset(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. ADD / EDIT 5-FIELD ASSET SUBMISSION MODAL OVERLAY */}
      {showModal && (
        <div className="modal-backdrop-blur-overlay">
          <div className="modal-content-card-box">
            <div className="modal-header-row">
              <h3>{editingIndex !== null ? "Edit Asset Record" : "Add Asset Record"}</h3>
              <button
                className="modal-close-dismiss-cross-btn"
                onClick={() => {
                  setShowModal(false);
                  setEditingIndex(null);
                }}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSaveAsset} className="modal-form-body-wrapper">

              {/* Field 1: Asset Type Dropdown Menu */}
              <div className="form-input-field-group">
                <label style={{ fontSize: "0.8rem", color: "#4b5563", display: "block", marginBottom: "4px" }}>Select Asset Type</label>
                <select value={type} onChange={(e) => setType(e.target.value)} style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #d1d5db" }}>
                  <option value="Gold / Jewelry">Gold / Jewelry</option>
                  <option value="Mutual Funds / Stocks">Mutual Funds / Stocks</option>
                  <option value="Fixed Deposit (FD)">Fixed Deposit (FD)</option>
                  <option value="Real Estate / Property">Real Estate / Property</option>
                </select>
              </div>

              {/* Field 2: Asset Name Text Entry */}
              <div className="form-input-field-group">
                <label style={{ fontSize: "0.8rem", color: "#4b5563", display: "block", marginBottom: "4px" }}>Asset Name</label>
                <input
                  type="text"
                  placeholder="e.g. Sovereign Gold Coins, Emergency FD"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              {/* Field 3: Asset Value Box */}
              <div className="form-input-field-group">
                <label style={{ fontSize: "0.8rem", color: "#4b5563", display: "block", marginBottom: "4px" }}>Current Valuation Market Price (₹)</label>
                <input
                  type="number"
                  placeholder="Enter valuation amount"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  required
                />
              </div>

              {/* Field 4: Bank Placement */}
              <div className="form-input-field-group">
                <label style={{ fontSize: "0.8rem", color: "#4b5563", display: "block", marginBottom: "4px" }}>Custodian / Bank Name</label>
                <input
                  type="text"
                  placeholder="e.g. SBI, Muthoot Finance, Zerodha"
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                />
              </div>

              {/* Field 5: Pledging Toggle Checkbox */}
              <div className="form-input-field-group" style={{ display: "flex", alignItems: "center", gap: "8px", padding: "4px 0" }}>
                <input
                  type="checkbox"
                  id="leverageCheckbox"
                  checked={isLeveragable}
                  onChange={(e) => setIsLeveragable(e.target.checked)}
                  style={{ width: "auto", cursor: "pointer" }}
                />
                <label htmlFor="leverageCheckbox" style={{ fontSize: "0.85rem", color: "#374151", cursor: "pointer" }}>
                  This asset is available for loan collateral / pledging paths
                </label>
              </div>

              <button type="submit" className="form-save-submit-btn-cta" disabled={isSubmitting} style={{ backgroundColor: "#2563eb", marginTop: "12px" }}>
                {isSubmitting
                  ? "Processing Transaction..."
                  : editingIndex !== null
                    ? "Save Asset Changes"
                    : "Securely Register Asset"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Assets;
