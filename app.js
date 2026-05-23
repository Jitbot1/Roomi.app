function createId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function") return globalThis.crypto.randomUUID();
  return `group-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

const storageKey = "roomi-state-v2";
const memoryStore = new Map();
let state = loadState();
let activeGroupId = state.activeGroupId || state.groups[0]?.id || null;
let activeView = state.activeView || "expenses";

const els = {
  homePage: document.querySelector("#homePage"),
  appShell: document.querySelector("#appShell"),
  enterAppButtons: document.querySelectorAll("[data-enter-app]"),
  onboardingPanel: document.querySelector("#onboardingPanel"),
  groupForm: document.querySelector("#groupForm"),
  groupName: document.querySelector("#groupName"),
  groupList: document.querySelector("#groupList"),
  memberForm: document.querySelector("#memberForm"),
  memberName: document.querySelector("#memberName"),
  memberList: document.querySelector("#memberList"),
  activeGroupTitle: document.querySelector("#activeGroupTitle"),
  openBalance: document.querySelector("#openBalance"),
  studyHours: document.querySelector("#studyHours"),
  doneTasks: document.querySelector("#doneTasks"),
  settleText: document.querySelector("#settleText"),
  settleSubtext: document.querySelector("#settleSubtext"),
  focusScore: document.querySelector("#focusScore"),
  payerSelect: document.querySelector("#payerSelect"),
  buddySelect: document.querySelector("#buddySelect"),
  ownerSelect: document.querySelector("#ownerSelect"),
  expenseForm: document.querySelector("#expenseForm"),
  studyForm: document.querySelector("#studyForm"),
  taskForm: document.querySelector("#taskForm"),
  expenseList: document.querySelector("#expenseList"),
  studyList: document.querySelector("#studyList"),
  taskList: document.querySelector("#taskList"),
  briefList: document.querySelector("#briefList")
};

function showApp() {
  els.homePage.classList.add("hidden");
  els.appShell.classList.remove("hidden");
  if (window.location.hash !== "#app") history.replaceState(null, "", "#app");
}

function showHome() {
  els.homePage.classList.remove("hidden");
  els.appShell.classList.add("hidden");
}

function loadState() {
  const saved = readStoredState();
  if (!saved) {
    return normalizeState({ groups: [], activeGroupId: null });
  }

  try {
    const parsed = JSON.parse(saved);
    if (Array.isArray(parsed.groups)) return normalizeState(parsed);
  } catch {
    removeStoredState();
  }

  return normalizeState({ groups: [], activeGroupId: null });
}

function readStoredState() {
  try {
    return localStorage.getItem(storageKey);
  } catch {
    return memoryStore.get(storageKey) || null;
  }
}

function writeStoredState(value) {
  memoryStore.set(storageKey, value);
  try {
    localStorage.setItem(storageKey, value);
  } catch {
    // Direct file pages can block localStorage. The in-memory copy keeps buttons working.
  }
}

function removeStoredState() {
  memoryStore.delete(storageKey);
  try {
    localStorage.removeItem(storageKey);
  } catch {
    // Nothing else to do when storage is unavailable.
  }
}

function normalizeState(rawState) {
  const groups = (Array.isArray(rawState.groups) ? rawState.groups : []).map((group) => ({
    id: group.id || createId(),
    name: group.name || "Untitled group",
    members: Array.isArray(group.members) && group.members.length ? group.members : ["You"],
    expenses: Array.isArray(group.expenses) ? group.expenses : [],
    study: Array.isArray(group.study) ? group.study : [],
    tasks: Array.isArray(group.tasks) ? group.tasks : []
  }));

  return {
    groups,
    activeGroupId: groups.some((group) => group.id === rawState.activeGroupId) ? rawState.activeGroupId : groups[0]?.id || null,
    activeView: ["expenses", "study", "tasks"].includes(rawState.activeView) ? rawState.activeView : "expenses"
  };
}

function saveState() {
  state.activeGroupId = activeGroupId;
  state.activeView = activeView;
  writeStoredState(JSON.stringify(state));
}

function getActiveGroup() {
  return state.groups.find((group) => group.id === activeGroupId) || state.groups[0] || null;
}

function money(value) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
}

function render() {
  const group = getActiveGroup();
  renderGroups(group);
  renderMembers(group);
  renderSelectors(group);
  renderSummary(group);
  renderExpenses(group);
  renderStudy(group);
  renderTasks(group);
  renderBrief(group);
  updateViews();
  saveState();
}

function renderGroups(activeGroup) {
  els.groupList.innerHTML = "";
  if (!state.groups.length) {
    els.groupList.innerHTML = `<div class="sidebar-empty">Create your first group to begin.</div>`;
    return;
  }

  state.groups.forEach((group) => {
    const row = document.createElement("div");
    row.className = `group-row${group.id === activeGroup?.id ? " is-active" : ""}`;

    const button = document.createElement("button");
    button.className = "group-button";
    button.type = "button";
    button.innerHTML = `
      <strong>${group.name}</strong>
      <span class="group-meta">
        <span>${group.members.length} people</span>
        <span>${group.expenses.length} expenses</span>
        <span>${group.study.length} sessions</span>
      </span>
    `;
    button.addEventListener("click", () => {
      activeGroupId = group.id;
      render();
    });

    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-group-button";
    deleteButton.type = "button";
    deleteButton.setAttribute("aria-label", `Delete ${group.name}`);
    deleteButton.title = `Delete ${group.name}`;
    deleteButton.innerHTML = `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 7h16" />
        <path d="M10 11v6" />
        <path d="M14 11v6" />
        <path d="M6 7l1 14h10l1-14" />
        <path d="M9 7V4h6v3" />
      </svg>
    `;
    deleteButton.addEventListener("click", (event) => {
      event.stopPropagation();
      deleteGroup(group.id);
    });

    row.append(button, deleteButton);
    els.groupList.append(row);
  });
}

function deleteGroup(groupId) {
  const deletedIndex = state.groups.findIndex((group) => group.id === groupId);
  state.groups = state.groups.filter((group) => group.id !== groupId);

  if (activeGroupId === groupId) {
    const nextGroup = state.groups[Math.max(0, deletedIndex - 1)] || state.groups[0];
    activeGroupId = nextGroup?.id || null;
  }

  render();
}

function renderSelectors(group) {
  [els.payerSelect, els.buddySelect, els.ownerSelect].forEach((select) => {
    select.innerHTML = group ? group.members.map((name) => `<option>${name}</option>`).join("") : "";
    select.disabled = !group;
  });
}

function renderMembers(group) {
  if (!group) {
    els.memberList.innerHTML = `<span class="member-chip muted">Create a group first</span>`;
    els.memberForm.classList.add("is-disabled");
    els.memberForm.querySelectorAll("input, button").forEach((control) => {
      control.disabled = true;
    });
    return;
  }

  els.memberList.innerHTML = group.members.map((member) => `<span class="member-chip">${member}</span>`).join("");
  els.memberForm.classList.remove("is-disabled");
  els.memberForm.querySelectorAll("input, button").forEach((control) => {
    control.disabled = false;
  });
}

function addMember(name) {
  const group = getActiveGroup();
  if (!group || !name) return;
  const exists = group.members.some((member) => member.toLowerCase() === name.toLowerCase());
  if (exists) return;
  group.members.push(name);
  render();
}

function renderSummary(group) {
  if (!group) {
    els.activeGroupTitle.textContent = "Create your first group";
    els.openBalance.textContent = "$0.00";
    els.studyHours.textContent = "0h 0m";
    els.doneTasks.textContent = "0/0";
    els.focusScore.textContent = "0%";
    els.settleText.textContent = "Nothing to settle";
    els.settleSubtext.textContent = "Create a group, then add shared expenses.";
    document.documentElement.style.setProperty("--focus", "0%");
    return;
  }

  const balances = calculateBalances(group);
  const openBalance = Object.values(balances).reduce((total, value) => total + Math.abs(value), 0) / 2;
  const studyMinutes = group.study.reduce((total, session) => total + Number(session.minutes), 0);
  const doneCount = group.tasks.filter((task) => task.done).length;
  const focus = Math.min(Math.round((studyMinutes / 360) * 100), 100);
  const settlement = getSettlement(balances);

  els.activeGroupTitle.textContent = group.name;
  els.openBalance.textContent = money(openBalance);
  els.studyHours.textContent = `${Math.floor(studyMinutes / 60)}h ${studyMinutes % 60}m`;
  els.doneTasks.textContent = `${doneCount}/${group.tasks.length}`;
  els.focusScore.textContent = `${focus}%`;
  document.documentElement.style.setProperty("--focus", `${focus}%`);

  if (settlement) {
    els.settleText.textContent = `${settlement.from} owes ${settlement.to}`;
    els.settleSubtext.textContent = `${money(settlement.amount)} would clear the biggest imbalance.`;
  } else {
    els.settleText.textContent = "All square";
    els.settleSubtext.textContent = "No one needs to settle up right now.";
  }
}

function calculateBalances(group) {
  const balances = Object.fromEntries(group.members.map((member) => [member, 0]));
  group.expenses.forEach((expense) => {
    const amount = Number(expense.amount);
    const share = amount / group.members.length;
    group.members.forEach((member) => {
      balances[member] -= share;
    });
    balances[expense.payer] += amount;
  });
  return balances;
}

function getSettlement(balances) {
  const entries = Object.entries(balances);
  const creditor = entries.reduce((best, entry) => (entry[1] > best[1] ? entry : best), entries[0]);
  const debtor = entries.reduce((best, entry) => (entry[1] < best[1] ? entry : best), entries[0]);
  const amount = Math.min(creditor[1], Math.abs(debtor[1]));
  if (amount < 0.01) return null;
  return { from: debtor[0], to: creditor[0], amount };
}

function renderExpenses(group) {
  if (!group) {
    els.expenseList.innerHTML = emptyRow("Create a group before adding expenses.");
    return;
  }

  els.expenseList.innerHTML =
    group.expenses
    .map(
      (expense) => `
      <article class="row-item">
        <p>
          <strong>${expense.title}</strong>
          <small>Paid by ${expense.payer} • split ${group.members.length} ways</small>
        </p>
        <span class="amount">${money(Number(expense.amount))}</span>
      </article>
    `
    )
    .join("") || emptyRow("No expenses yet.");
}

function renderStudy(group) {
  if (!group) {
    els.studyList.innerHTML = emptyRow("Create a group before logging study sessions.");
    return;
  }

  els.studyList.innerHTML =
    group.study
      .map(
        (session) => `
        <article class="row-item">
          <p>
            <strong>${session.title}</strong>
            <small>With ${session.buddy}</small>
          </p>
          <span class="amount">${session.minutes} min</span>
        </article>
      `
      )
      .join("") || emptyRow("No study sessions yet.");
}

function renderTasks(group) {
  if (!group) {
    els.taskList.innerHTML = emptyRow("Create a group before adding tasks.");
    return;
  }

  els.taskList.innerHTML =
    group.tasks
      .map(
        (task, index) => `
        <article class="row-item task-row${task.done ? " is-done" : ""}">
          <input type="checkbox" ${task.done ? "checked" : ""} aria-label="Mark ${task.title} done" data-task="${index}" />
          <p>
            <strong>${task.title}</strong>
            <small>${task.owner}</small>
          </p>
          <small>${task.done ? "Done" : "Open"}</small>
        </article>
      `
      )
      .join("") || emptyRow("No tasks yet.");

  els.taskList.querySelectorAll("[data-task]").forEach((checkbox) => {
    checkbox.addEventListener("change", (event) => {
      group.tasks[Number(event.target.dataset.task)].done = event.target.checked;
      render();
    });
  });
}

function emptyRow(text) {
  return `<article class="row-item"><p><strong>${text}</strong><small>Add one above when the group is ready.</small></p></article>`;
}

function renderBrief(group) {
  if (!group) {
    els.briefList.innerHTML = `
      <article class="brief-item">
        <strong>Start here</strong>
        <small>Create a group from the sidebar. Roomi will unlock expenses, study, tasks, and the brief for that group.</small>
      </article>
    `;
    return;
  }

  const balances = calculateBalances(group);
  const settlement = getSettlement(balances);
  const openTasks = group.tasks.filter((task) => !task.done);
  const studyMinutes = group.study.reduce((total, session) => total + Number(session.minutes), 0);
  const briefs = [];

  if (settlement) {
    briefs.push({
      tone: "alert",
      title: "Money",
      body: `${settlement.from} can send ${settlement.to} ${money(settlement.amount)} to smooth the group balance.`
    });
  }

  if (studyMinutes < 180) {
    briefs.push({
      tone: "warning",
      title: "Study",
      body: `Log ${180 - studyMinutes} more minutes to hit a basic weekly focus floor.`
    });
  }

  if (openTasks.length) {
    briefs.push({
      tone: "",
      title: "Tasks",
      body: `${openTasks.length} open item${openTasks.length === 1 ? "" : "s"} still need an owner push.`
    });
  }

  if (!briefs.length) {
    briefs.push({ tone: "", title: "Clean loop", body: "Balances, study, and shared tasks are all in good shape." });
  }

  els.briefList.innerHTML = briefs
    .map(
      (brief) => `
      <article class="brief-item ${brief.tone}">
        <strong>${brief.title}</strong>
        <small>${brief.body}</small>
      </article>
    `
    )
    .join("");
}

function updateViews() {
  const hasGroup = Boolean(getActiveGroup());
  els.onboardingPanel.classList.toggle("hidden", hasGroup);
  [els.expenseForm, els.studyForm, els.taskForm].forEach((form) => {
    form.classList.toggle("is-disabled", !hasGroup);
    form.querySelectorAll("input, select, button").forEach((control) => {
      control.disabled = !hasGroup;
    });
  });

  document.querySelectorAll(".tab-button").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.view === activeView);
  });
  ["expenses", "study", "tasks"].forEach((view) => {
    document.querySelector(`#${view}View`).classList.toggle("hidden", view !== activeView);
  });
}

document.querySelectorAll(".tab-button").forEach((button) => {
  button.addEventListener("click", (event) => {
    event.preventDefault();
    activeView = button.dataset.view;
    updateViews();
    saveState();
  });
});

els.enterAppButtons.forEach((button) => {
  button.addEventListener("click", showApp);
});

els.groupForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = els.groupName.value.trim();
  if (!name) return;

  const group = {
    id: createId(),
    name,
    members: ["You"],
    expenses: [],
    study: [],
    tasks: []
  };

  state.groups.unshift(group);
  activeGroupId = group.id;
  els.groupForm.reset();
  render();
});

els.memberForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = els.memberName.value.trim();
  addMember(name);
  els.memberForm.reset();
});

els.expenseForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!getActiveGroup()) return;
  const form = new FormData(event.currentTarget);
  getActiveGroup().expenses.unshift({
    title: form.get("title").trim(),
    amount: Number(form.get("amount")),
    payer: form.get("payer")
  });
  event.currentTarget.reset();
  render();
});

els.studyForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!getActiveGroup()) return;
  const form = new FormData(event.currentTarget);
  getActiveGroup().study.unshift({
    title: form.get("title").trim(),
    minutes: Number(form.get("minutes")),
    buddy: form.get("buddy")
  });
  event.currentTarget.reset();
  render();
});

els.taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!getActiveGroup()) return;
  const form = new FormData(event.currentTarget);
  getActiveGroup().tasks.unshift({
    title: form.get("title").trim(),
    owner: form.get("owner"),
    done: false
  });
  event.currentTarget.reset();
  render();
});

try {
  render();
  if (window.location.hash === "#app") showApp();
  else showHome();
} catch (error) {
  document.body.insertAdjacentHTML(
    "afterbegin",
    `<div class="app-error">Roomi hit a startup issue. Refresh the page or open it through http://localhost:4173.</div>`
  );
  throw error;
}
