"use strict";

// Storage helpers keep all dashboard data in this browser without a backend.
const STORAGE_KEYS = {
  name: "daylight.userName",
  tasks: "daylight.tasks",
  links: "daylight.quickLinks",
};

function readStorage(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Keep the current session usable when browser storage is unavailable.
  }
}

function readJSON(key, fallback) {
  const storedValue = readStorage(key);
  if (storedValue === null) return fallback;

  try {
    const parsedValue = JSON.parse(storedValue);
    return parsedValue;
  } catch {
    return fallback;
  }
}

function persistJSON(key, value) {
  writeStorage(key, JSON.stringify(value));
}

// Shared helpers for safe rendering, IDs, and inline feedback.
function createId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function showMessage(element, message) {
  element.textContent = message;
  element.hidden = false;
}

function clearMessage(element) {
  element.textContent = "";
  element.hidden = true;
}

// Greeting and local live clock.
const greetingText = document.querySelector("#greeting-text");
const currentDate = document.querySelector("#current-date");
const clockTime = document.querySelector("#clock-time");
const nameTrigger = document.querySelector("#user-name-trigger");
const nameForm = document.querySelector("#name-form");
const nameInput = document.querySelector("#name-input");
const nameCancel = document.querySelector("#name-cancel");
const nameMessage = document.querySelector("#name-message");

const storedName = readStorage(STORAGE_KEYS.name);
let userName = storedName && storedName.trim() ? storedName.trim() : "Friend";
nameTrigger.textContent = userName;

function greetingForHour(hour) {
  if (hour >= 5 && hour < 12) return "Good Morning,";
  if (hour >= 12 && hour < 17) return "Good Afternoon,";
  if (hour >= 17 && hour < 21) return "Good Evening,";
  return "Good Night,";
}

function updateClock() {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  const seconds = String(now.getSeconds()).padStart(2, "0");
  clockTime.textContent = `${hours}:${minutes}:${seconds}`;
  clockTime.dateTime = now.toISOString();
  currentDate.textContent = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(now);
  greetingText.textContent = greetingForHour(now.getHours());
}

function closeNameEditor() {
  nameForm.hidden = true;
  nameTrigger.hidden = false;
  clearMessage(nameMessage);
}

nameTrigger.addEventListener("click", () => {
  nameInput.value = userName === "Friend" ? "" : userName;
  nameTrigger.hidden = true;
  nameForm.hidden = false;
  clearMessage(nameMessage);
  nameInput.focus();
});

nameCancel.addEventListener("click", closeNameEditor);
nameForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const nextName = nameInput.value.trim();
  if (!nextName) {
    showMessage(nameMessage, "Please enter a name, or cancel to keep Friend.");
    nameInput.focus();
    return;
  }
  userName = nextName;
  nameTrigger.textContent = userName;
  writeStorage(STORAGE_KEYS.name, userName);
  closeNameEditor();
});

nameInput.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeNameEditor();
});

updateClock();
window.setInterval(updateClock, 1000);

// Focus timer uses an absolute deadline so delayed callbacks do not add drift.
const TIMER_DURATION_MS = 25 * 60 * 1000;
const timerTime = document.querySelector("#timer-time");
const timerCaption = document.querySelector("#timer-caption");
const timerNotice = document.querySelector("#timer-notice");
const timerStart = document.querySelector("#timer-start");
const timerStop = document.querySelector("#timer-stop");
const timerReset = document.querySelector("#timer-reset");
let timerRemainingMs = TIMER_DURATION_MS;
let timerDeadline = null;
let timerIntervalId = null;

function formatTimer(milliseconds) {
  const totalSeconds = Math.ceil(Math.max(0, milliseconds) / 1000);
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function updateTimerDisplay() {
  const remainingMs = timerDeadline === null
    ? timerRemainingMs
    : Math.max(0, timerDeadline - Date.now());
  timerTime.textContent = formatTimer(remainingMs);
  timerTime.setAttribute("aria-label", `${Math.ceil(remainingMs / 60000)} minutes remaining`);

  if (timerDeadline !== null && remainingMs <= 0) finishTimer();
}

function finishTimer() {
  if (timerIntervalId !== null) window.clearInterval(timerIntervalId);
  timerIntervalId = null;
  timerDeadline = null;
  timerRemainingMs = 0;
  timerTime.textContent = "00:00";
  timerTime.setAttribute("aria-label", "Focus session complete");
  timerCaption.textContent = "A moment well spent";
  timerStart.disabled = true;
  timerStop.disabled = true;
  showMessage(timerNotice, "Session complete. Take a well-earned break.");
}

function startTimer() {
  if (timerIntervalId !== null || timerRemainingMs <= 0) return;
  clearMessage(timerNotice);
  timerDeadline = Date.now() + timerRemainingMs;
  timerCaption.textContent = "You’re in focus mode";
  timerStart.disabled = true;
  timerStop.disabled = false;
  updateTimerDisplay();
  timerIntervalId = window.setInterval(updateTimerDisplay, 200);
}

function stopTimer() {
  if (timerIntervalId === null) return;
  timerRemainingMs = Math.max(0, timerDeadline - Date.now());
  window.clearInterval(timerIntervalId);
  timerIntervalId = null;
  timerDeadline = null;
  if (timerRemainingMs <= 0) {
    finishTimer();
    return;
  }
  timerStart.disabled = timerRemainingMs <= 0;
  timerStop.disabled = true;
  timerCaption.textContent = "Paused — pick it up when ready";
  updateTimerDisplay();
}

function resetTimer() {
  if (timerIntervalId !== null) window.clearInterval(timerIntervalId);
  timerIntervalId = null;
  timerDeadline = null;
  timerRemainingMs = TIMER_DURATION_MS;
  timerStart.disabled = false;
  timerStop.disabled = true;
  timerCaption.textContent = "Ready when you are";
  clearMessage(timerNotice);
  updateTimerDisplay();
}

timerStart.addEventListener("click", startTimer);
timerStop.addEventListener("click", stopTimer);
timerReset.addEventListener("click", resetTimer);

// To-do list state, validation, rendering, completion, editing, and deletion.
const taskForm = document.querySelector("#task-form");
const taskInput = document.querySelector("#task-input");
const taskMessage = document.querySelector("#task-message");
const taskList = document.querySelector("#task-list");
const taskCount = document.querySelector("#task-count");
const taskEmptyState = document.querySelector("#task-empty-state");
const loadedTasks = readJSON(STORAGE_KEYS.tasks, []);
let tasks = Array.isArray(loadedTasks)
  ? loadedTasks.filter((task) => task && typeof task.text === "string").map((task) => ({
    id: typeof task.id === "string" ? task.id : createId(),
    text: task.text,
    completed: Boolean(task.completed),
  }))
  : [];

function saveTasks() {
  persistJSON(STORAGE_KEYS.tasks, tasks);
}

function createTaskAction(label, symbol, className, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `task-action ${className}`;
  button.setAttribute("aria-label", label);
  button.textContent = symbol;
  button.addEventListener("click", onClick);
  return button;
}

function renderTask(task) {
  const item = document.createElement("li");
  item.className = `task-row${task.completed ? " is-complete" : ""}`;
  item.dataset.taskId = task.id;

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "task-check";
  checkbox.checked = task.completed;
  checkbox.setAttribute("aria-label", `${task.completed ? "Mark incomplete" : "Mark complete"}: ${task.text}`);
  checkbox.addEventListener("change", () => {
    task.completed = checkbox.checked;
    saveTasks();
    renderTasks();
  });
  item.append(checkbox);

  const textButton = document.createElement("button");
  textButton.type = "button";
  textButton.className = "task-text-button";
  textButton.textContent = task.text;
  textButton.setAttribute("aria-label", `Edit task: ${task.text}`);
  textButton.addEventListener("click", () => beginTaskEdit(task.id));
  item.append(textButton);

  const actions = document.createElement("div");
  actions.className = "task-actions";
  actions.append(createTaskAction("Edit task", "✎", "edit-task", () => beginTaskEdit(task.id)));
  actions.append(createTaskAction("Delete task", "×", "delete-task", () => deleteTask(task.id)));
  item.append(actions);
  return item;
}

function renderTasks() {
  taskList.replaceChildren(...tasks.map(renderTask));
  taskCount.textContent = `${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}`;
  taskEmptyState.hidden = tasks.length > 0;
}

function beginTaskEdit(taskId) {
  const task = tasks.find((entry) => entry.id === taskId);
  const item = taskList.querySelector(`[data-task-id="${CSS.escape(taskId)}"]`);
  if (!task || !item) return;

  const originalText = task.text;
  const editForm = document.createElement("form");
  editForm.className = "task-edit-form";
  editForm.noValidate = true;

  const input = document.createElement("input");
  input.type = "text";
  input.maxLength = 160;
  input.value = originalText;
  input.setAttribute("aria-label", "Edit task text");

  const message = document.createElement("span");
  message.className = "visually-hidden";
  message.setAttribute("role", "status");
  message.setAttribute("aria-live", "polite");

  const saveButton = document.createElement("button");
  saveButton.type = "submit";
  saveButton.className = "button button-primary";
  saveButton.textContent = "Save";

  const cancelButton = document.createElement("button");
  cancelButton.type = "button";
  cancelButton.className = "button button-quiet";
  cancelButton.textContent = "Cancel";
  cancelButton.addEventListener("click", () => renderTasks());

  editForm.append(input, saveButton, cancelButton, message);
  item.replaceChildren(editForm);
  input.focus();
  input.select();

  editForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const nextText = input.value.trim();
    if (!nextText) {
      message.textContent = "Task text cannot be empty.";
      message.className = "form-message";
      input.focus();
      return;
    }
    task.text = nextText;
    saveTasks();
    renderTasks();
  });

  input.addEventListener("keydown", (event) => {
    if (event.key === "Escape") renderTasks();
  });
}

function deleteTask(taskId) {
  tasks = tasks.filter((task) => task.id !== taskId);
  saveTasks();
  renderTasks();
  clearMessage(taskMessage);
}

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = taskInput.value.trim();
  if (!text) {
    showMessage(taskMessage, "Enter a task before adding it.");
    taskInput.focus();
    return;
  }

  tasks.push({ id: createId(), text, completed: false });
  saveTasks();
  renderTasks();
  taskInput.value = "";
  clearMessage(taskMessage);
  taskInput.focus();
});

taskInput.addEventListener("input", () => clearMessage(taskMessage));
renderTasks();

// Quick links load useful defaults once, then persist user-managed links.
const DEFAULT_LINKS = [
  { id: "default-github", name: "GitHub", url: "https://github.com" },
  { id: "default-google", name: "Google", url: "https://google.com" },
  { id: "default-youtube", name: "YouTube", url: "https://youtube.com" },
  { id: "default-mdn", name: "MDN Web Docs", url: "https://developer.mozilla.org" },
];
const linkForm = document.querySelector("#link-form");
const linkNameInput = document.querySelector("#link-name-input");
const linkUrlInput = document.querySelector("#link-url-input");
const linkMessage = document.querySelector("#link-message");
const quickLinkList = document.querySelector("#quick-link-list");
const savedLinks = readStorage(STORAGE_KEYS.links);
const loadedLinks = readJSON(STORAGE_KEYS.links, []);
let quickLinks = savedLinks === null
  ? DEFAULT_LINKS.map((link) => ({ ...link }))
  : (Array.isArray(loadedLinks) ? loadedLinks : []).filter((link) => (
    link && typeof link.name === "string" && typeof link.url === "string"
  )).map((link) => ({
    id: typeof link.id === "string" ? link.id : createId(),
    name: link.name,
    url: normalizeUrl(link.url),
  })).filter((link) => link.name.trim() && link.url);

if (savedLinks === null) persistJSON(STORAGE_KEYS.links, quickLinks);

function saveQuickLinks() {
  persistJSON(STORAGE_KEYS.links, quickLinks);
}

function renderQuickLinks() {
  quickLinkList.replaceChildren();
  if (quickLinks.length === 0) {
    const emptyItem = document.createElement("li");
    emptyItem.className = "link-empty";
    emptyItem.textContent = "No saved links yet. Add one below.";
    quickLinkList.append(emptyItem);
    return;
  }

  quickLinks.forEach((link) => {
    const item = document.createElement("li");
    item.className = "quick-link-item";

    const anchor = document.createElement("a");
    anchor.className = "quick-link-anchor";
    anchor.href = link.url;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    anchor.setAttribute("aria-label", `Open ${link.name} in a new tab`);

    const monogram = document.createElement("span");
    monogram.className = "link-monogram";
    monogram.setAttribute("aria-hidden", "true");
    monogram.textContent = link.name.trim().charAt(0) || "↗";
    const name = document.createElement("span");
    name.className = "quick-link-name";
    name.textContent = link.name;
    anchor.append(monogram, name);

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "delete-link";
    deleteButton.textContent = "×";
    deleteButton.setAttribute("aria-label", `Delete ${link.name} quick link`);
    deleteButton.addEventListener("click", () => {
      quickLinks = quickLinks.filter((entry) => entry.id !== link.id);
      saveQuickLinks();
      renderQuickLinks();
    });

    item.append(anchor, deleteButton);
    quickLinkList.append(item);
  });
}

function normalizeUrl(rawUrl) {
  const trimmedUrl = rawUrl.trim();
  const hasWebProtocol = /^https?:\/\//i.test(trimmedUrl);
  const normalizedUrl = hasWebProtocol ? trimmedUrl : `https://${trimmedUrl}`;

  try {
    const parsedUrl = new URL(normalizedUrl);
    if (!/^https?:$/.test(parsedUrl.protocol) || !parsedUrl.hostname.includes(".")) return null;
    return parsedUrl.href;
  } catch {
    return null;
  }
}

linkForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = linkNameInput.value.trim();
  const urlText = linkUrlInput.value.trim();
  if (!name || !urlText) {
    showMessage(linkMessage, "Enter both a website name and URL.");
    (!name ? linkNameInput : linkUrlInput).focus();
    return;
  }

  const url = normalizeUrl(urlText);
  if (!url) {
    showMessage(linkMessage, "Enter a valid website URL, such as example.com.");
    linkUrlInput.focus();
    return;
  }

  quickLinks.push({ id: createId(), name, url });
  saveQuickLinks();
  renderQuickLinks();
  linkForm.reset();
  clearMessage(linkMessage);
  linkNameInput.focus();
});

linkNameInput.addEventListener("input", () => clearMessage(linkMessage));
linkUrlInput.addEventListener("input", () => clearMessage(linkMessage));
renderQuickLinks();
