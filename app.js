const STORAGE_KEY = "moneyBuddyTransactions";
const BUDGET_KEY = "moneyBuddyBudget";
const GOALS_KEY = "moneyBuddyGoals";

let transactions = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
let budget = Number(localStorage.getItem(BUDGET_KEY)) || 0;
let goals = JSON.parse(localStorage.getItem(GOALS_KEY)) || [];

const $ = (id) => document.getElementById(id);

function formatMoney(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(value || 0);
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
  localStorage.setItem(BUDGET_KEY, budget);
  localStorage.setItem(GOALS_KEY, JSON.stringify(goals));
}

function setToday() {
  $("date").value = new Date().toISOString().split("T")[0];
}

function getFilteredTransactions() {
  const filter = $("monthFilter").value;
  if (filter !== "thisMonth") return transactions;

  const now = new Date();
  return transactions.filter((t) => {
    const d = new Date(t.date);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });
}

function updateDashboard() {
  const list = getFilteredTransactions();
  const income = list
    .filter(t => t.type === "income")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const expenses = list
    .filter(t => t.type === "expense")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const balance = income - expenses;
  const rate = income > 0 ? Math.max(0, Math.round((balance / income) * 100)) : 0;

  $("incomeTotal").textContent = formatMoney(income);
  $("expenseTotal").textContent = formatMoney(expenses);
  $("balanceTotal").textContent = formatMoney(balance);
  $("savingRate").textContent = `${rate}%`;
  $("heroBalance").textContent = formatMoney(balance);

  if (balance > 0) {
    $("heroMessage").textContent = "You're keeping your spending under control.";
  } else if (balance < 0) {
    $("heroMessage").textContent = "Your expenses are higher than your income.";
  } else {
    $("heroMessage").textContent = "Start adding your transactions.";
  }

  const percentage = budget > 0 ? Math.min(100, Math.round((expenses / budget) * 100)) : 0;
  $("budgetProgress").style.width = `${percentage}%`;
  $("spentText").textContent = `${formatMoney(expenses)} spent`;
  $("budgetText").textContent = `${formatMoney(budget)} budget`;

  if (!budget) {
    $("budgetStatus").textContent = "Budget not set";
  } else if (expenses > budget) {
    $("budgetStatus").textContent = "⚠️ Over budget";
  } else {
    $("budgetStatus").textContent = `${100 - percentage}% remaining`;
  }

  renderCategories(list);
}

function renderCategories(list) {
  const expenses = list.filter(t => t.type === "expense");
  const totals = {};

  expenses.forEach(t => {
    totals[t.category] = (totals[t.category] || 0) + Number(t.amount);
  });

  const entries = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  const max = entries.length ? entries[0][1] : 1;

  $("categorySummary").innerHTML = entries.length
    ? entries.map(([category, value]) => `
      <div class="category-row">
        <span>${category}</span>
        <div class="category-track">
          <div class="category-fill" style="width:${Math.round((value / max) * 100)}%"></div>
        </div>
        <strong>${formatMoney(value)}</strong>
      </div>
    `).join("")
    : `<p class="empty">Add expenses to see category insights.</p>`;
}

function renderTransactions() {
  const list = [...getFilteredTransactions()].sort((a, b) => new Date(b.date) - new Date(a.date));
  $("transactionTable").innerHTML = "";

  $("emptyState").style.display = list.length ? "none" : "block";

  list.forEach(t => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${new Date(t.date).toLocaleDateString("en-IN")}</td>
      <td>${escapeHtml(t.description || "No description")}</td>
      <td>${escapeHtml(t.category)}</td>
      <td class="${t.type === "income" ? "amount-income" : "amount-expense"}">
        ${t.type === "income" ? "+" : "-"}${formatMoney(t.amount)}
      </td>
      <td><button class="delete-btn" data-id="${t.id}">Delete</button></td>
    `;
    $("transactionTable").appendChild(row);
  });
}

function renderGoals() {
  if (!goals.length) {
    $("goalsList").innerHTML = `<p class="empty">No savings goals yet.</p>`;
    return;
  }

  $("goalsList").innerHTML = goals.map(goal => `
    <div class="goal-card">
      <h4>${escapeHtml(goal.name)}</h4>
      <p>Target: ${formatMoney(goal.target)}</p>
      <div class="goal-progress">
        <div style="width:${Math.min(100, goal.progress)}%"></div>
      </div>
      <p>${goal.progress}% complete</p>
      <button class="delete-btn" data-goal-id="${goal.id}">Delete goal</button>
    </div>
  `).join("");
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  }[char]));
}

$("transactionForm").addEventListener("submit", (event) => {
  event.preventDefault();

  const transaction = {
    id: Date.now(),
    type: $("type").value,
    amount: Number($("amount").value),
    category: $("category").value,
    description: $("description").value.trim(),
    date: $("date").value
  };

  transactions.push(transaction);
  saveData();
  event.target.reset();
  setToday();
  updateUI();
});

$("budgetForm").addEventListener("submit", (event) => {
  event.preventDefault();
  budget = Number($("budgetAmount").value);
  saveData();
  $("budgetAmount").value = "";
  updateUI();
});

$("goalForm").addEventListener("submit", (event) => {
  event.preventDefault();

  goals.push({
    id: Date.now(),
    name: $("goalName").value.trim(),
    target: Number($("goalTarget").value),
    progress: 0
  });

  saveData();
  event.target.reset();
  renderGoals();
});

$("transactionTable").addEventListener("click", (event) => {
  if (!event.target.matches(".delete-btn")) return;

  const id = Number(event.target.dataset.id);
  transactions = transactions.filter(t => t.id !== id);
  saveData();
  updateUI();
});

$("goalsList").addEventListener("click", (event) => {
  if (!event.target.matches("[data-goal-id]")) return;

  const id = Number(event.target.dataset.goalId);
  goals = goals.filter(g => g.id !== id);
  saveData();
  renderGoals();
});

$("clearBtn").addEventListener("click", () => {
  if (!transactions.length) return;

  if (confirm("Delete all transactions?")) {
    transactions = [];
    saveData();
    updateUI();
  }
});

$("monthFilter").addEventListener("change", updateUI);

$("themeBtn").addEventListener("click", () => {
  document.body.classList.toggle("dark");
  localStorage.setItem("moneyBuddyTheme",
    document.body.classList.contains("dark") ? "dark" : "light"
  );
  $("themeBtn").textContent = document.body.classList.contains("dark") ? "☀️" : "🌙";
});

function updateUI() {
  updateDashboard();
  renderTransactions();
  renderGoals();
}

if (localStorage.getItem("moneyBuddyTheme") === "dark") {
  document.body.classList.add("dark");
  $("themeBtn").textContent = "☀️";
}

setToday();
$("budgetAmount").value = budget || "";
updateUI();
