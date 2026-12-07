import React, { useState } from 'react';
import './SettingsPage.css';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../utils/apiConfig';

const SettingsPage = () => {
  const { language, setLanguage, t, supportedLanguages } = useLanguage();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('account');
  const [saveSuccessMessage, setSaveSuccessMessage] = useState('');

  // Account State - load from real authenticated user data
  const [profile, setProfile] = useState(() => {
    try {
      const stored = localStorage.getItem('user_profile');
      if (stored) return JSON.parse(stored);
    } catch (e) {}

    const userEmail = (localStorage.getItem("userEmail") || "").toLowerCase().trim();
    const userName = localStorage.getItem("userName") || localStorage.getItem(`${userEmail}_name`) || "";
    const userPhone = localStorage.getItem(`${userEmail}_phone`) || "";
    const userOccupation = localStorage.getItem(`${userEmail}_occupation`) || "";
    const userIncome = localStorage.getItem(`${userEmail}_totalIncome`) || "";
    const userCity = localStorage.getItem(`${userEmail}_city`) || "";
    const primaryBank = localStorage.getItem("fintwin_primary_bank") || "";

    return {
      fullName: userName,
      email: userEmail,
      phone: userPhone,
      occupation: userOccupation,
      monthlyIncome: userIncome,
      primaryBank: primaryBank,
      city: userCity
    };
  });

  // Linked banks state - only shows primary institution once user links a bank
  const [linkedBanks, setLinkedBanks] = useState(() => {
    try {
      const saved = localStorage.getItem("fintwin_linked_banks");
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return [];
  });
  const [showLinkBankModal, setShowLinkBankModal] = useState(false);
  const [newBankData, setNewBankData] = useState({
    bankName: "State Bank of India",
    accountNumber: "",
    accountType: "Savings"
  });

  const handleLinkNewBank = (e) => {
    e.preventDefault();
    if (!newBankData.bankName) return;
    const accountMask = newBankData.accountNumber
      ? `•••• ${newBankData.accountNumber.slice(-4)}`
      : "Active Account";

    const newBank = {
      name: newBankData.bankName,
      accountMask,
      accountType: newBankData.accountType,
      linkedAt: new Date().toISOString()
    };

    const updated = [...linkedBanks, newBank];
    setLinkedBanks(updated);
    localStorage.setItem("fintwin_linked_banks", JSON.stringify(updated));
    localStorage.setItem("fintwin_primary_bank", newBank.name);
    setProfile(prev => ({ ...prev, primaryBank: newBank.name }));
    setShowLinkBankModal(false);
    setSaveSuccessMessage(`${newBank.name} linked successfully as Primary Bank!`);
    setTimeout(() => setSaveSuccessMessage(''), 3000);
  };

  // Notifications State
  const [notifications, setNotifications] = useState({
    emiAlerts: true,
    schemeUpdates: true,
    portfolioDigest: false,
    securityAlerts: true
  });

  // Security Form State
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  const handleProfileChange = (e) => {
    const { name, value } = e.target;
    setProfile((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    localStorage.setItem('user_profile', JSON.stringify(profile));
    if (profile.primaryBank) {
      localStorage.setItem('fintwin_primary_bank', profile.primaryBank);
    } else {
      localStorage.removeItem('fintwin_primary_bank');
    }
    setSaveSuccessMessage('Profile information saved successfully!');
    setTimeout(() => setSaveSuccessMessage(''), 3000);
  };

  const handleLanguageChange = async (langCode) => {
    setLanguage(langCode);
    const userEmail = (localStorage.getItem("userEmail") || "user").toLowerCase().trim();
    localStorage.setItem(`${userEmail}_language`, langCode);
    localStorage.setItem(`${userEmail}_languageSelected`, "true");

    const token = localStorage.getItem("token");
    if (token) {
      apiRequest(
        "put",
        "/api/profile/language",
        { preferredLanguage: langCode },
        {
          headers: {
            "x-auth-token": token,
            "Authorization": `Bearer ${token}`
          }
        }
      ).catch(() => {});
    }

    setSaveSuccessMessage(`Language updated to ${supportedLanguages.find(l => l.code === langCode)?.name}!`);
    setTimeout(() => setSaveSuccessMessage(''), 3000);
  };

  const handlePasswordSubmit = (e) => {
    e.preventDefault();
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      alert('New password and confirmation do not match.');
      return;
    }
    setSaveSuccessMessage('Password changed successfully!');
    setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setTimeout(() => setSaveSuccessMessage(''), 3000);
  };

  const handleLogout = () => {
    if (window.confirm('Are you sure you want to sign out of FinTwin?')) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      sessionStorage.clear();
      navigate('/', { replace: true });
    }
  };

  return (
    <div className="settings-page-container">
      {/* Header */}
      <div className="settings-header">
        <h1>{t('settings_title', 'Account & System Settings')}</h1>
        <p>{t('settings_subtitle', 'Manage your personal profile, regional language, security, and appearance')}</p>
      </div>

      {saveSuccessMessage && (
        <div style={{
          background: '#dcfce7',
          color: '#15803d',
          padding: '12px 18px',
          borderRadius: '8px',
          marginBottom: '20px',
          fontWeight: 600,
          fontSize: '14px',
          border: '1px solid #86efac'
        }}>
          ✓ {saveSuccessMessage}
        </div>
      )}

      {/* Settings Grid Layout */}
      <div className="settings-layout">
        {/* Navigation Sidebar */}
        <div className="settings-nav">
          <button
            className={`settings-nav-item ${activeTab === 'account' ? 'active' : ''}`}
            onClick={() => setActiveTab('account')}
          >
            <span>👤</span>
            <span>{t('settings_tab_account', 'Account Profile')}</span>
          </button>

          <button
            className={`settings-nav-item ${activeTab === 'appearance' ? 'active' : ''}`}
            onClick={() => setActiveTab('appearance')}
          >
            <span>🎨</span>
            <span>{t('settings_tab_appearance', 'Appearance')}</span>
          </button>

          <button
            className={`settings-nav-item ${activeTab === 'language' ? 'active' : ''}`}
            onClick={() => setActiveTab('language')}
          >
            <span>🌐</span>
            <span>{t('settings_tab_language', 'Language')}</span>
          </button>

          <button
            className={`settings-nav-item ${activeTab === 'notifications' ? 'active' : ''}`}
            onClick={() => setActiveTab('notifications')}
          >
            <span>🔔</span>
            <span>{t('settings_tab_notifications', 'Notifications')}</span>
          </button>

          <button
            className={`settings-nav-item ${activeTab === 'security' ? 'active' : ''}`}
            onClick={() => setActiveTab('security')}
          >
            <span>🔒</span>
            <span>{t('settings_tab_security', 'Security & Access')}</span>
          </button>
        </div>

        {/* Content Panel */}
        <div className="settings-content-card">
          {/* TAB 1: Account Profile */}
          {activeTab === 'account' && (
            <div>
              <h2 className="settings-section-title">Personal Financial Profile</h2>
              <p className="settings-section-sub">
                Your personal and demographic financial information used by FinTwin AI to evaluate eligibility.
              </p>

              <form onSubmit={handleSaveProfile} className="settings-form">
                <div className="settings-form-row">
                  <div className="settings-form-group">
                    <label>{t('settings_full_name', 'Full Name')}</label>
                    <input
                      type="text"
                      name="fullName"
                      value={profile.fullName}
                      onChange={handleProfileChange}
                      required
                    />
                  </div>
                  <div className="settings-form-group">
                    <label>{t('settings_email', 'Email Address')}</label>
                    <input
                      type="email"
                      name="email"
                      value={profile.email}
                      onChange={handleProfileChange}
                      required
                    />
                  </div>
                </div>

                <div className="settings-form-row">
                  <div className="settings-form-group">
                    <label>{t('settings_phone', 'Phone Number')}</label>
                    <input
                      type="text"
                      name="phone"
                      value={profile.phone}
                      onChange={handleProfileChange}
                    />
                  </div>
                  <div className="settings-form-group">
                    <label>City & State</label>
                    <input
                      type="text"
                      name="city"
                      value={profile.city}
                      onChange={handleProfileChange}
                    />
                  </div>
                </div>

                <div className="settings-form-row">
                  <div className="settings-form-group">
                    <label>{t('settings_occupation', 'Occupation')}</label>
                    <input
                      type="text"
                      name="occupation"
                      value={profile.occupation}
                      onChange={handleProfileChange}
                    />
                  </div>
                  <div className="settings-form-group">
                    <label>Monthly In-hand Income (₹)</label>
                    <input
                      type="number"
                      name="monthlyIncome"
                      value={profile.monthlyIncome}
                      onChange={handleProfileChange}
                    />
                  </div>
                </div>

                <div className="settings-form-group">
                  <label>Primary Banking Institution</label>
                  {linkedBanks.length === 0 ? (
                    <div style={{
                      padding: "16px",
                      background: "#f8fafc",
                      border: "1.5px dashed #cbd5e1",
                      borderRadius: "10px",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "14px",
                      flexWrap: "wrap"
                    }}>
                      <div>
                        <span style={{ fontSize: "14px", fontWeight: "700", color: "#64748b" }}>
                          No Bank Linked Yet
                        </span>
                        <p style={{ margin: "4px 0 0 0", fontSize: "12.5px", color: "#94a3b8" }}>
                          Primary Banking Institution will appear here once you link your bank account with FinTwin.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowLinkBankModal(true)}
                        style={{
                          background: "#800020",
                          color: "#ffffff",
                          border: "none",
                          padding: "8px 16px",
                          borderRadius: "8px",
                          fontSize: "13px",
                          fontWeight: "600",
                          cursor: "pointer"
                        }}
                      >
                        + Link Bank Account
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                      <select
                        name="primaryBank"
                        value={profile.primaryBank}
                        onChange={handleProfileChange}
                        style={{ flex: 1 }}
                      >
                        {linkedBanks.map((b, idx) => (
                          <option key={idx} value={b.name}>
                            {b.name} ({b.accountMask})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setShowLinkBankModal(true)}
                        style={{
                          background: "#f1f5f9",
                          color: "#334155",
                          border: "1px solid #cbd5e1",
                          padding: "10px 14px",
                          borderRadius: "8px",
                          fontSize: "12.5px",
                          fontWeight: "600",
                          cursor: "pointer",
                          whiteSpace: "nowrap"
                        }}
                      >
                        + Link Another
                      </button>
                    </div>
                  )}
                </div>

                <button type="submit" className="settings-btn-save">
                  {t('save', 'Save Changes')}
                </button>
              </form>
            </div>
          )}

          {/* TAB 2: Appearance */}
          {activeTab === 'appearance' && (
            <div>
              <h2 className="settings-section-title">Theme & Appearance</h2>
              <p className="settings-section-sub">
                Customize how FinTwin looks on your device.
              </p>

              <div className="settings-theme-options">
                <div
                  className={`settings-theme-box ${theme === 'light' ? 'active' : ''}`}
                  onClick={() => setTheme('light')}
                >
                  <span style={{ fontSize: '32px' }}>☀️</span>
                  <strong className="settings-theme-title">
                    {t('settings_light_mode', 'Light Theme')}
                  </strong>
                  <span className="settings-theme-desc">Clean and vibrant aesthetic</span>
                </div>

                <div
                  className={`settings-theme-box ${theme === 'dark' ? 'active' : ''}`}
                  onClick={() => setTheme('dark')}
                >
                  <span style={{ fontSize: '32px' }}>🌙</span>
                  <strong className="settings-theme-title">
                    {t('settings_dark_mode', 'Dark Theme')}
                  </strong>
                  <span className="settings-theme-desc">Deep slate for night usage</span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Language */}
          {activeTab === 'language' && (
            <div>
              <h2 className="settings-section-title">{t('settings_select_language', 'Select Application Language')}</h2>
              <p className="settings-section-sub">
                Choose your preferred regional language. FinTwin dynamically translates dashboard navigation, loan tools, AI chat prompts, and financial summaries.
              </p>

              <div className="settings-lang-grid">
                {supportedLanguages.map((lang) => (
                  <div
                    key={lang.code}
                    className={`settings-lang-card ${language === lang.code ? 'active' : ''}`}
                    onClick={() => handleLanguageChange(lang.code)}
                  >
                    <div className="settings-lang-native">{lang.native}</div>
                    <div className="settings-lang-english">{lang.name}</div>
                    {language === lang.code && (
                      <span style={{ fontSize: '11px', color: '#800020', fontWeight: 700, marginTop: '6px', display: 'inline-block' }}>
                        ✓ Active
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: Notifications */}
          {activeTab === 'notifications' && (
            <div>
              <h2 className="settings-section-title">Notification Preferences</h2>
              <p className="settings-section-sub">
                Manage notifications for monthly EMIs, market dividends, and government scheme registration deadlines.
              </p>

              <div className="settings-toggle-list">
                <div className="settings-toggle-item">
                  <div className="settings-toggle-text">
                    <h4>Monthly Loan EMI Reminders</h4>
                    <p>Receive notifications 3 days before upcoming bank loan EMI debits</p>
                  </div>
                  <label className="switch">
                    <input
                      type="checkbox"
                      checked={notifications.emiAlerts}
                      onChange={(e) => setNotifications({ ...notifications, emiAlerts: e.target.checked })}
                    />
                    <span className="slider"></span>
                  </label>
                </div>

                <div className="settings-toggle-item">
                  <div className="settings-toggle-text">
                    <h4>Government Scheme Eligibility & Deadlines</h4>
                    <p>Get notified when you qualify for newly launched Central or State subsidy schemes</p>
                  </div>
                  <label className="switch">
                    <input
                      type="checkbox"
                      checked={notifications.schemeUpdates}
                      onChange={(e) => setNotifications({ ...notifications, schemeUpdates: e.target.checked })}
                    />
                    <span className="slider"></span>
                  </label>
                </div>

                <div className="settings-toggle-item">
                  <div className="settings-toggle-text">
                    <h4>Weekly Portfolio & Market Digest</h4>
                    <p>Receive summary of stock gains, mutual fund NAVs, and sovereign bond returns</p>
                  </div>
                  <label className="switch">
                    <input
                      type="checkbox"
                      checked={notifications.portfolioDigest}
                      onChange={(e) => setNotifications({ ...notifications, portfolioDigest: e.target.checked })}
                    />
                    <span className="slider"></span>
                  </label>
                </div>

                <div className="settings-toggle-item">
                  <div className="settings-toggle-text">
                    <h4>Security & Login Activity Alerts</h4>
                    <p>Instant SMS and Email notification on new device log-in</p>
                  </div>
                  <label className="switch">
                    <input
                      type="checkbox"
                      checked={notifications.securityAlerts}
                      onChange={(e) => setNotifications({ ...notifications, securityAlerts: e.target.checked })}
                    />
                    <span className="slider"></span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: Security */}
          {activeTab === 'security' && (
            <div>
              <h2 className="settings-section-title">Security & Session Management</h2>
              <p className="settings-section-sub">
                Manage your master FinTwin credentials and account security.
              </p>

              <form onSubmit={handlePasswordSubmit} className="settings-form">
                <div className="settings-form-group">
                  <label>Current Password</label>
                  <input
                    type="password"
                    placeholder="••••••••"
                    value={passwordData.currentPassword}
                    onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                    required
                  />
                </div>

                <div className="settings-form-row">
                  <div className="settings-form-group">
                    <label>New Password</label>
                    <input
                      type="password"
                      placeholder="••••••••"
                      value={passwordData.newPassword}
                      onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                      required
                    />
                  </div>
                  <div className="settings-form-group">
                    <label>Confirm New Password</label>
                    <input
                      type="password"
                      placeholder="••••••••"
                      value={passwordData.confirmPassword}
                      onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <button type="submit" className="settings-btn-save">
                  {t('settings_change_password', 'Update Password')}
                </button>
              </form>

              <div className="settings-danger-zone">
                <h4 style={{ margin: '0 0 6px 0', color: '#b91c1c' }}>Session Termination</h4>
                <p style={{ margin: '0 0 16px 0', fontSize: '13px', color: '#64748b' }}>
                  Sign out of all sessions and return to the login screen.
                </p>
                <button type="button" className="settings-btn-danger" onClick={handleLogout}>
                  {t('settings_logout', 'Sign Out of FinTwin')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Link Bank Account Modal */}
      {showLinkBankModal && (
        <div style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          backgroundColor: "rgba(15, 23, 42, 0.5)",
          backdropFilter: "blur(4px)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 1000
        }}>
          <div style={{
            background: "#ffffff",
            borderRadius: "16px",
            width: "90%",
            maxWidth: "460px",
            padding: "24px",
            boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.1)"
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <h3 style={{ margin: 0, fontSize: "1.15rem", color: "#0f172a" }}>Link Bank Account</h3>
              <button
                type="button"
                onClick={() => setShowLinkBankModal(false)}
                style={{ background: "none", border: "none", fontSize: "20px", cursor: "pointer", color: "#64748b" }}
              >
                ×
              </button>
            </div>
            <form onSubmit={handleLinkNewBank}>
              <div style={{ marginBottom: "14px" }}>
                <label style={{ display: "block", fontSize: "13px", fontWeight: "600", marginBottom: "6px", color: "#334155" }}>
                  Select Bank Institution
                </label>
                <select
                  value={newBankData.bankName}
                  onChange={(e) => setNewBankData({ ...newBankData, bankName: e.target.value })}
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "8px", border: "1px solid #cbd5e1" }}
                  required
                >
                  <option value="State Bank of India">State Bank of India (SBI)</option>
                  <option value="HDFC Bank">HDFC Bank</option>
                  <option value="ICICI Bank">ICICI Bank</option>
                  <option value="Axis Bank">Axis Bank</option>
                  <option value="Punjab National Bank">Punjab National Bank (PNB)</option>
                  <option value="Bank of Baroda">Bank of Baroda</option>
                  <option value="Kotak Mahindra Bank">Kotak Mahindra Bank</option>
                </select>
              </div>

              <div style={{ marginBottom: "14px" }}>
                <label style={{ display: "block", fontSize: "13px", fontWeight: "600", marginBottom: "6px", color: "#334155" }}>
                  Account Number (Optional / Demo)
                </label>
                <input
                  type="text"
                  placeholder="e.g. 501004928192"
                  value={newBankData.accountNumber}
                  onChange={(e) => setNewBankData({ ...newBankData, accountNumber: e.target.value })}
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "8px", border: "1px solid #cbd5e1", boxSizing: "border-box" }}
                />
              </div>

              <div style={{ marginBottom: "20px" }}>
                <label style={{ display: "block", fontSize: "13px", fontWeight: "600", marginBottom: "6px", color: "#334155" }}>
                  Account Type
                </label>
                <select
                  value={newBankData.accountType}
                  onChange={(e) => setNewBankData({ ...newBankData, accountType: e.target.value })}
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "8px", border: "1px solid #cbd5e1" }}
                >
                  <option value="Savings">Savings Account</option>
                  <option value="Current">Current / Business Account</option>
                  <option value="Salary">Salary Account</option>
                </select>
              </div>

              <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
                <button
                  type="button"
                  onClick={() => setShowLinkBankModal(false)}
                  style={{ padding: "8px 16px", borderRadius: "8px", border: "1px solid #cbd5e1", background: "#f8fafc", cursor: "pointer" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{ padding: "8px 16px", borderRadius: "8px", border: "none", background: "#800020", color: "#ffffff", fontWeight: "600", cursor: "pointer" }}
                >
                  Link Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SettingsPage;
