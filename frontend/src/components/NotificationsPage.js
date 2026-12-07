import React, { useState, useMemo } from "react";
import {
  Bell,
  CheckCheck,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Sparkles,
  TrendingUp,
  RotateCcw,
  ExternalLink
} from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import "./NotificationsPage.css";

export const INITIAL_DEMO_NOTIFICATIONS = [
  {
    id: "demo-budget-alert",
    title: "Budget Alert",
    description: "You have used 85% of your monthly Shopping budget.",
    category: "Budget Alerts",
    type: "warning",
    status: "85% Used",
    targetSection: "budget",
    isDemo: true,
    read: false,
    createdAt: new Date(Date.now() - 25 * 60 * 1000).toISOString()
  },
  {
    id: "demo-tx-update",
    title: "Transaction Update",
    description: "Your recent expense of ₹1,500 has been recorded successfully.",
    category: "Transaction Notifications",
    type: "success",
    status: "Recorded",
    targetSection: "dashboard",
    targetAnchor: "transactions-report-section",
    isDemo: true,
    read: false,
    createdAt: new Date(Date.now() - 90 * 60 * 1000).toISOString()
  },
  {
    id: "demo-savings-reminder",
    title: "Savings Reminder",
    description: "You have ₹5,000 remaining in your monthly budget.",
    category: "Budget Alerts",
    type: "info",
    status: "Budget Buffer",
    targetSection: "budget",
    isDemo: true,
    read: false,
    createdAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString()
  },
  {
    id: "demo-payment-reminder",
    title: "Payment Reminder",
    description: "Your upcoming bill payment is due soon.",
    category: "Payment Reminders",
    type: "reminder",
    status: "Due Soon",
    targetSection: "dashboard",
    targetAnchor: "transactions-report-section",
    isDemo: true,
    read: false,
    createdAt: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString()
  },
  {
    id: "demo-financial-update",
    title: "Financial Update",
    description: "Your monthly financial summary is ready to review.",
    category: "Financial Updates",
    type: "info",
    status: "Monthly Review",
    targetSection: "budget",
    isDemo: true,
    read: true,
    createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
  },
  {
    id: "demo-ai-advisor",
    title: "AI Advisor Update",
    description: "Your spending analysis is available. Check your latest recommendations.",
    category: "AI Advisor Notifications",
    type: "success",
    status: "AI Ready",
    targetSection: "advisor",
    isDemo: true,
    read: false,
    createdAt: new Date(Date.now() - 36 * 60 * 60 * 1000).toISOString()
  },
  {
    id: "demo-stock-update",
    title: "Stock Market Daily Sync",
    description: "Daily NSE & Global equity prices have been refreshed for market exploration.",
    category: "Stock Updates",
    type: "info",
    status: "Daily Update",
    targetSection: "stocks",
    isDemo: true,
    read: true,
    createdAt: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString()
  }
];

const NOTIFICATION_CATEGORIES = [
  "All",
  "Budget Alerts",
  "Transaction Notifications",
  "Payment Reminders",
  "Financial Updates",
  "AI Advisor Notifications",
  "Stock Updates",
  "Account Notifications"
];

const DESTINATION_LABELS = {
  budget: "Budget Planning",
  dashboard: "Transactions & Dashboard",
  advisor: "AI Advisor",
  stocks: "Stocks",
  insurance: "Insurance",
  loans: "Loans",
  goals: "Goals",
  investments: "Investments",
  settings: "Settings"
};

export default function NotificationsPage({
  notifications = [],
  onNotificationClick,
  onMarkSingleRead,
  onMarkAllRead,
  onDeleteNotification,
  onResetDemoNotifications
}) {
  const { t } = useLanguage();
  const [readFilter, setReadFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [sourceFilter, setSourceFilter] = useState("all");

  const realCount = notifications.filter((n) => !n.isDemo).length;
  const demoCount = notifications.filter((n) => n.isDemo).length;
  const unreadCount = notifications.filter((n) => !n.read).length;

  const filteredNotifications = useMemo(() => {
    return notifications.filter((n) => {
      if (readFilter === "unread" && n.read) return false;
      if (sourceFilter === "real" && n.isDemo) return false;
      if (sourceFilter === "demo" && !n.isDemo) return false;
      if (categoryFilter !== "All") {
        const cat = n.category || "Account Notifications";
        if (cat !== categoryFilter) return false;
      }
      return true;
    });
  }, [notifications, readFilter, categoryFilter, sourceFilter]);

  const renderIcon = (notif) => {
    if (notif.category === "AI Advisor Notifications") return <Sparkles size={17} />;
    if (notif.category === "Stock Updates") return <TrendingUp size={17} />;
    if (notif.type === "success") return <CheckCircle2 size={17} />;
    if (notif.type === "warning") return <AlertTriangle size={17} />;
    return <Clock size={17} />;
  };

  return (
    <div className="notifications-page-container">
      {/* HEADER */}
      <div className="ntf-header">
        <div>
          <h2>{t("notif_title", "Notifications")}</h2>
          <p>
            Manage budget alerts, transaction updates, payment reminders, AI insights, and market sync notices in one place.
          </p>
        </div>
        <div className="ntf-header-actions">
          {unreadCount > 0 && (
            <button type="button" className="ntf-primary-btn" onClick={onMarkAllRead}>
              <CheckCheck size={16} /> Mark All as Read ({unreadCount})
            </button>
          )}
          {typeof onResetDemoNotifications === "function" && (
            <button
              type="button"
              className="ntf-secondary-btn"
              onClick={onResetDemoNotifications}
              title="Restore sample demo notifications for UI testing"
            >
              <RotateCcw size={15} /> Restore Demo Samples
            </button>
          )}
        </div>
      </div>

      {/* SUMMARY STATS */}
      <div className="ntf-stats-row">
        <div className="ntf-stat-chip">
          <span>Total</span>
          <strong>{notifications.length}</strong>
        </div>
        <div className="ntf-stat-chip unread">
          <span>Unread</span>
          <strong>{unreadCount}</strong>
        </div>
        <div className="ntf-stat-chip">
          <span>Account Alerts</span>
          <strong>{realCount}</strong>
        </div>
        <div className="ntf-stat-chip demo">
          <span>Demo Samples</span>
          <strong>{demoCount}</strong>
        </div>
      </div>

      {/* FILTER BAR */}
      <div className="ntf-filter-toolbar">
        <div className="ntf-tab-group">
          <button
            type="button"
            className={`ntf-tab ${readFilter === "all" ? "active" : ""}`}
            onClick={() => setReadFilter("all")}
          >
            All ({notifications.length})
          </button>
          <button
            type="button"
            className={`ntf-tab ${readFilter === "unread" ? "active" : ""}`}
            onClick={() => setReadFilter("unread")}
          >
            Unread ({unreadCount})
          </button>
        </div>

        <div className="ntf-select-group">
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            {NOTIFICATION_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat === "All" ? "All Categories" : cat}
              </option>
            ))}
          </select>

          <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)}>
            <option value="all">Account + Demo Notifications</option>
            <option value="real">Account Notifications Only</option>
            <option value="demo">Demo Samples Only</option>
          </select>
        </div>
      </div>

      {/* NOTIFICATIONS LIST */}
      {filteredNotifications.length === 0 ? (
        <div className="ntf-empty-state">
          <Bell size={40} />
          <h4>No Notifications to Show</h4>
          <p>
            {readFilter === "unread"
              ? "You're all caught up! Every notification has been read."
              : "No notifications match your selected category or filter."}
          </p>
        </div>
      ) : (
        <div className="ntf-list">
          {filteredNotifications.map((notif) => {
            const destLabel = DESTINATION_LABELS[notif.targetSection] || "Dashboard";
            return (
              <div
                key={notif.id}
                className={`ntf-card ${!notif.read ? "unread" : ""}`}
                onClick={() => onNotificationClick && onNotificationClick(notif)}
              >
                <div className={`ntf-icon-box ${notif.type || "info"}`}>{renderIcon(notif)}</div>

                <div className="ntf-card-body">
                  <div className="ntf-card-top">
                    <div className="ntf-title-group">
                      {!notif.read && <span className="ntf-unread-dot" title="Unread" />}
                      <h4>{notif.title}</h4>
                      <span className="ntf-cat-pill">
                        {notif.category || "Account Notifications"}
                      </span>
                      {notif.isDemo ? (
                        <span className="ntf-demo-badge">Demo Sample</span>
                      ) : (
                        <span className="ntf-real-badge">Real Alert</span>
                      )}
                    </div>
                    <span className="ntf-time">
                      {notif.createdAt
                        ? new Date(notif.createdAt).toLocaleString("en-IN", {
                            dateStyle: "medium",
                            timeStyle: "short"
                          })
                        : ""}
                    </span>
                  </div>

                  <p className="ntf-message">{notif.description}</p>

                  <div className="ntf-card-footer">
                    <span className="ntf-dest-hint">
                      Opens: <strong>{destLabel}</strong> <ExternalLink size={12} />
                    </span>

                    <div className="ntf-row-actions" onClick={(e) => e.stopPropagation()}>
                      {!notif.read && (
                        <button
                          type="button"
                          className="ntf-action-btn"
                          onClick={() => onMarkSingleRead && onMarkSingleRead(notif)}
                        >
                          <CheckCircle2 size={14} /> Mark as Read
                        </button>
                      )}
                      <button
                        type="button"
                        className="ntf-action-btn danger"
                        onClick={() => onDeleteNotification && onDeleteNotification(notif)}
                        title="Delete Notification"
                      >
                        <Trash2 size={14} /> Delete
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
