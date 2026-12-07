/**
 * Persists authenticated JWT token and user profile fields into browser storage
 * so all downstream FinTwin views stay synchronized across password and OAuth logins.
 */
export function persistAuthSession(token, user = {}, setLanguage) {
  localStorage.setItem("token", token);
  localStorage.setItem("user", JSON.stringify(user));

  localStorage.setItem("userName", user.name || "");
  localStorage.setItem("userEmail", user.email || "");
  localStorage.setItem("age", user.age || "");
  localStorage.setItem("phone", user.phone || "");
  localStorage.setItem("occupation", user.occupation || "");
  localStorage.setItem("employmentType", user.employmentType || "");
  localStorage.setItem("city", user.city || "");
  localStorage.setItem("dependents", user.dependents || "");
  localStorage.setItem("totalIncome", user.monthlyIncome || "");
  localStorage.setItem("totalExpenses", user.monthlyExpenses || "");
  localStorage.setItem("riskTolerance", user.riskTolerance || "");
  localStorage.setItem("investmentHorizon", user.investmentTimeline || "");
  localStorage.setItem("financialGoal", user.financialGoals || "");

  if (user.email) {
    const normalizedEmail = user.email.toLowerCase().trim();
    localStorage.setItem(`${user.email}_age`, user.age || "");
    if (user.preferredLanguage) {
      localStorage.setItem(`${normalizedEmail}_language`, user.preferredLanguage);
      localStorage.setItem(`${normalizedEmail}_languageSelected`, "true");
      if (typeof setLanguage === "function") {
        setLanguage(user.preferredLanguage);
      }
    }
  }

  sessionStorage.setItem("justLoggedIn", "true");
}
