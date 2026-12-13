const STORAGE_KEY = "dailyNotes.tasks.v1";

const taskForm = document.querySelector("#taskForm");
const taskInput = document.querySelector("#taskInput");
const dateInput = document.querySelector("#dateInput");
const priorityInput = document.querySelector("#priorityInput");
const taskList = document.querySelector("#taskList");
const emptyState = document.querySelector("#emptyState");
const searchInput = document.querySelector("#searchInput");
const dateFilter = document.querySelector("#dateFilter");
const priorityFilter = document.querySelector("#priorityFilter");
const statusFilter = document.querySelector("#statusFilter");
const submitButton = document.querySelector("#submitButton");
const cancelEdit = document.querySelector("#cancelEdit");

let tasks = loadTasks();
let editingId = null;

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function formatDate(value) {
  if (!value) return "Tanpa tanggal";
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("id-ID", {
    day: "numeric", month: "short", year: "numeric"
  });
}

function updateStats() {
  const today = localDateString();
  const todaysTasks = tasks.filter(task => task.date === today);
  const completedToday = todaysTasks.filter(task => task.done).length;
  const percent = todaysTasks.length ? Math.round(completedToday / todaysTasks.length * 100) : 0;

  document.querySelector("#totalCount").textContent = tasks.length;
  document.querySelector("#pendingCount").textContent = tasks.filter(task => !task.done).length;
  document.querySelector("#doneCount").textContent = tasks.filter(task => task.done).length;
  document.querySelector("#progressText").textContent = `${percent}%`;
  document.querySelector("#progressBar").style.width = `${percent}%`;
}

function getVisibleTasks() {
  const search = searchInput.value.trim().toLocaleLowerCase("id");
  const dateMode = dateFilter.value;
  const priorityMode = priorityFilter.value;
  const statusMode = statusFilter.value;
  const today = localDateString();

  return tasks
    .filter(task => task.text.toLocaleLowerCase("id").includes(search))
    .filter(task => priorityMode === "all" || task.priority === priorityMode)
    .filter(task => statusMode === "all" || (statusMode === "done" ? task.done : !task.done))
    .filter(task => {
      if (dateMode === "today") return task.date === today;
      if (dateMode === "upcoming") return task.date > today;
      if (dateMode === "overdue") return task.date < today && !task.done;
      return true;
    })
    .sort((a, b) => {
      if (a.done !== b.done) return Number(a.done) - Number(b.done);
      const priorityRank = { urgent: 0, ingat: 1, biasa: 2 };
      if (priorityRank[a.priority] !== priorityRank[b.priority]) {
        return priorityRank[a.priority] - priorityRank[b.priority];
      }
      return a.date.localeCompare(b.date) || b.createdAt - a.createdAt;
    });
}

function renderTasks() {
  const visibleTasks = getVisibleTasks();
  taskList.replaceChildren();
  emptyState.classList.toggle("hidden", visibleTasks.length > 0);
  document.querySelector("#visibleCount").textContent = `${visibleTasks.length} kegiatan`;

  visibleTasks.forEach(task => {
    const item = document.createElement("article");
    item.className = `task-item${task.done ? " is-done" : ""}`;

    const check = document.createElement("button");
    check.className = "check-button";
    check.type = "button";
    check.setAttribute("aria-label", task.done ? "Tandai belum selesai" : "Tandai selesai");
    check.textContent = task.done ? "✓" : "";
    check.addEventListener("click", () => toggleTask(task.id));

    const copy = document.createElement("div");
    copy.className = "task-copy";
    const title = document.createElement("div");
    title.className = "task-title";
    title.textContent = task.text;

    const meta = document.createElement("div");
    meta.className = "task-meta";
    const date = document.createElement("span");
    date.className = "meta";
    date.textContent = `▦ ${formatDate(task.date)}`;
    const priority = document.createElement("span");
    priority.className = `priority ${task.priority}`;
    priority.textContent = { urgent: "Urgent", biasa: "Biasa", ingat: "Perlu diingat" }[task.priority];

    meta.append(date, priority);
    if (!task.done && task.date < localDateString()) {
      const overdue = document.createElement("span");
      overdue.className = "overdue-label";
      overdue.textContent = "Terlambat";
      meta.append(overdue);
    }
    copy.append(title, meta);

    const actions = document.createElement("div");
    actions.className = "task-actions";
    const edit = document.createElement("button");
    edit.className = "icon-button";
    edit.type = "button";
    edit.textContent = "Edit";
    edit.addEventListener("click", () => startEdit(task.id));
    const remove = document.createElement("button");
    remove.className = "icon-button delete";
    remove.type = "button";
    remove.textContent = "Hapus";
    remove.addEventListener("click", () => deleteTask(task.id));
    actions.append(edit, remove);

    item.append(check, copy, actions);
    taskList.append(item);
  });

  updateStats();
}

function resetForm() {
  editingId = null;
  taskForm.reset();
  dateInput.value = localDateString();
  document.querySelector("#formHeading").textContent = "Tambah kegiatan";
  submitButton.textContent = "＋ Tambah kegiatan";
  cancelEdit.classList.add("hidden");
}

taskForm.addEventListener("submit", event => {
  event.preventDefault();
  const text = taskInput.value.trim();
  if (!text || !dateInput.value) return;

  if (editingId) {
    tasks = tasks.map(task => task.id === editingId
      ? { ...task, text, date: dateInput.value, priority: priorityInput.value }
      : task);
  } else {
    tasks.push({
      id: (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`),
      text,
      date: dateInput.value,
      priority: priorityInput.value,
      done: false,
      createdAt: Date.now()
    });
  }

  saveTasks();
  resetForm();
  renderTasks();
});

function toggleTask(id) {
  tasks = tasks.map(task => task.id === id ? { ...task, done: !task.done } : task);
  saveTasks();
  renderTasks();
}

function deleteTask(id) {
  const task = tasks.find(item => item.id === id);
  if (!task || !confirm(`Hapus kegiatan "${task.text}"?`)) return;
  tasks = tasks.filter(item => item.id !== id);
  if (editingId === id) resetForm();
  saveTasks();
  renderTasks();
}

function startEdit(id) {
  const task = tasks.find(item => item.id === id);
  if (!task) return;
  editingId = id;
  taskInput.value = task.text;
  dateInput.value = task.date;
  priorityInput.value = task.priority;
  document.querySelector("#formHeading").textContent = "Edit kegiatan";
  submitButton.textContent = "Simpan perubahan";
  cancelEdit.classList.remove("hidden");
  taskInput.focus();
  document.querySelector(".composer").scrollIntoView({ behavior: "smooth", block: "center" });
}

cancelEdit.addEventListener("click", resetForm);
[searchInput, dateFilter, priorityFilter, statusFilter].forEach(control => {
  control.addEventListener("input", renderTasks);
});

document.querySelector("#todayLabel").textContent = new Date().toLocaleDateString("id-ID", {
  weekday: "long", day: "numeric", month: "long", year: "numeric"
});
dateInput.value = localDateString();
renderTasks();
