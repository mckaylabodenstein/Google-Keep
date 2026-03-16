const noteForm = document.getElementById("noteForm");
const noteTitle = document.getElementById("noteTitle");
const noteContent = document.getElementById("noteContent");
const noteTheme = document.getElementById("noteTheme");
const noteReminder = document.getElementById("noteReminder");
const notesContainer = document.getElementById("notesContainer");
const emptyState = document.getElementById("emptyState");
const emptyMessage = document.getElementById("emptyMessage");
const searchInput = document.getElementById("searchInput");
const colourPalette = document.getElementById("colourPalette");
const toast = document.getElementById("toast");

const sidebar = document.getElementById("sidebar");
const menuToggle = document.getElementById("menuToggle");
const refreshBtn = document.getElementById("refreshBtn");
const settingsBtn = document.getElementById("settingsBtn");
const themeIcon = document.getElementById("themeIcon");

const notesBtn = document.getElementById("notesBtn");
const remindersBtn = document.getElementById("remindersBtn");
const labelsBtn = document.getElementById("labelsBtn");
const binBtn = document.getElementById("binBtn");

const labelsPanel = document.getElementById("labelsPanel");
const labelChips = document.getElementById("labelChips");
const closeLabelsBtn = document.getElementById("closeLabelsBtn");

const STORAGE_KEY = "keepCloneNotes";
const THEME_KEY = "keepCloneDarkMode";
const SIDEBAR_KEY = "keepCloneSidebarCollapsed";

const themeDefaults = {
  Study: { emoji: "📘", colour: "#cbf0f8" },
  Personal: { emoji: "💖", colour: "#fdcfe8" },
  Work: { emoji: "💼", colour: "#fff475" },
  Shopping: { emoji: "🛒", colour: "#ccff90" }
};

let notes = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
let currentView = "notes";
let selectedColour = "default";
let currentLabelFilter = "All";
let draggedId = null;
let toastTimer = null;

function saveNotes() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
}

function saveDarkMode(isDark) {
  localStorage.setItem(THEME_KEY, JSON.stringify(isDark));
}

function saveSidebarState(isCollapsed) {
  localStorage.setItem(SIDEBAR_KEY, JSON.stringify(isCollapsed));
}

function showToast(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("show");

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2200);
}

function escapeHTML(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function formatReminder(dateString) {
  if (!dateString) return "";

  const date = new Date(dateString);

  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function updateThemeIcon() {
  if (document.body.classList.contains("dark")) {
    themeIcon.textContent = "light_mode";
  } else {
    themeIcon.textContent = "dark_mode";
  }
}

function applyDarkMode() {
  const isDark = JSON.parse(localStorage.getItem(THEME_KEY)) || false;
  document.body.classList.toggle("dark", isDark);
  updateThemeIcon();
}

function applySidebarState() {
  const isCollapsed = JSON.parse(localStorage.getItem(SIDEBAR_KEY)) || false;
  sidebar.classList.toggle("collapsed", isCollapsed);
}

function setActiveSidebarButton() {
  document.querySelectorAll(".side-item[data-view]").forEach((btn) => {
    btn.classList.remove("active");
  });

  if (currentView === "notes") notesBtn.classList.add("active");
  if (currentView === "reminders") remindersBtn.classList.add("active");
  if (currentView === "bin") binBtn.classList.add("active");
}

function getVisibleNotes() {
  let filteredNotes = [...notes];

  if (currentView === "notes") {
    filteredNotes = filteredNotes.filter((note) => !note.inBin);
  }

  if (currentView === "reminders") {
    filteredNotes = filteredNotes.filter((note) => !note.inBin && note.reminder);
  }

  if (currentView === "bin") {
    filteredNotes = filteredNotes.filter((note) => note.inBin);
  }

  if (currentLabelFilter !== "All") {
    filteredNotes = filteredNotes.filter((note) => note.theme === currentLabelFilter);
  }

  const query = searchInput.value.trim().toLowerCase();

  if (query) {
    filteredNotes = filteredNotes.filter((note) => {
      const titleMatch = (note.title || "").toLowerCase().includes(query);
      const contentMatch = (note.content || "").toLowerCase().includes(query);
      const themeMatch = (note.theme || "").toLowerCase().includes(query);
      return titleMatch || contentMatch || themeMatch;
    });
  }

  return filteredNotes;
}

function updateEmptyState(visibleNotes) {
  if (visibleNotes.length > 0) {
    emptyState.style.display = "none";
    return;
  }

  emptyState.style.display = "block";

  if (currentView === "notes") {
    emptyMessage.textContent = "Notes you add appear here";
  } else if (currentView === "reminders") {
    emptyMessage.textContent = "No reminder notes yet";
  } else if (currentView === "bin") {
    emptyMessage.textContent = "Your bin is empty";
  } else {
    emptyMessage.textContent = "Nothing to show here";
  }
}

function getThemeBadge(note) {
  if (!note.theme || !themeDefaults[note.theme]) return "";
  const { emoji } = themeDefaults[note.theme];
  return `<span class="badge">${emoji} ${escapeHTML(note.theme)}</span>`;
}

function getReminderBadge(note) {
  if (!note.reminder) return "";
  return `<span class="badge">🔔 ${escapeHTML(formatReminder(note.reminder))}</span>`;
}

function renderLabelChips() {
  const labels = ["All", ...Object.keys(themeDefaults)];
  const labelCounts = {
    All: notes.filter((note) => !note.inBin).length
  };

  Object.keys(themeDefaults).forEach((label) => {
    labelCounts[label] = notes.filter(
      (note) => !note.inBin && note.theme === label
    ).length;
  });

  labelChips.innerHTML = "";

  labels.forEach((label) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "label-chip";
    if (label === currentLabelFilter) chip.classList.add("active");
    chip.textContent = `${label} (${labelCounts[label] || 0})`;

    chip.addEventListener("click", () => {
      currentLabelFilter = label;
      renderLabelChips();
      renderNotes();
    });

    labelChips.appendChild(chip);
  });
}

function getNoteBackgroundColour(note) {
  if (!note.colour || note.colour === "default") {
    return null;
  }
  return note.colour;
}

function renderNotes() {
  const visibleNotes = getVisibleNotes();
  notesContainer.innerHTML = "";

  visibleNotes.forEach((note) => {
    const noteCard = document.createElement("article");
    noteCard.className = "note-card";
    noteCard.dataset.id = String(note.id);

    const backgroundColour = getNoteBackgroundColour(note);

    if (backgroundColour) {
      noteCard.style.background = backgroundColour;
    } else {
      noteCard.classList.add("default-card");
    }

    if (currentView !== "bin") {
      noteCard.setAttribute("draggable", "true");
    }

    const titleHTML = note.title
      ? `<h3>${escapeHTML(note.title)}</h3>`
      : `<h3>Untitled</h3>`;

    const cardFooter =
      currentView === "bin"
        ? `
          <div class="note-card-footer">
            <button class="note-action-btn restore-btn" data-id="${note.id}">Restore</button>
            <button class="note-action-btn permanently-delete-btn" data-id="${note.id}">Delete forever</button>
          </div>
        `
        : `
          <div class="note-card-footer">
            <button class="note-action-btn move-bin-btn" data-id="${note.id}">Move to Bin</button>
          </div>
        `;

    noteCard.innerHTML = `
      <div class="note-card-top">
        <div>
          ${titleHTML}
        </div>
        ${currentView !== "bin" ? `<span class="drag-handle" title="Drag to reorder">⋮⋮</span>` : ""}
      </div>

      <div class="note-meta">
        ${getThemeBadge(note)}
        ${getReminderBadge(note)}
      </div>

      <p>${escapeHTML(note.content)}</p>
      ${cardFooter}
    `;

    notesContainer.appendChild(noteCard);
  });

  updateEmptyState(visibleNotes);
  renderLabelChips();
}

function resetForm() {
  noteTitle.value = "";
  noteContent.value = "";
  noteTheme.value = "";
  noteReminder.value = "";
  selectedColour = "default";

  document.querySelectorAll(".colour-btn").forEach((btn) => {
    btn.classList.remove("selected");
  });

  const defaultBtn = document.querySelector('.colour-btn[data-colour="default"]');
  if (defaultBtn) defaultBtn.classList.add("selected");
}

function addNote(title, content, colour, theme, reminder) {
  const newNote = {
    id: Date.now(),
    title: title.trim() || "Untitled",
    content: content.trim(),
    colour,
    theme,
    reminder,
    inBin: false,
    createdAt: new Date().toISOString()
  };

  notes.unshift(newNote);
  saveNotes();
  renderNotes();
  showToast("Note added");
}

function moveToBin(id) {
  const note = notes.find((item) => item.id === id);
  if (!note) return;

  note.inBin = true;
  saveNotes();
  renderNotes();
  showToast("Note moved to Bin");
}

function restoreFromBin(id) {
  const note = notes.find((item) => item.id === id);
  if (!note) return;

  note.inBin = false;
  saveNotes();
  renderNotes();
  showToast("Note restored");
}

function deleteForever(id) {
  notes = notes.filter((note) => note.id !== id);
  saveNotes();
  renderNotes();
  showToast("Note deleted permanently");
}

function reorderNotes(dragId, targetId) {
  if (!dragId || !targetId || dragId === targetId) return;

  const dragIndex = notes.findIndex((note) => note.id === Number(dragId));
  const targetIndex = notes.findIndex((note) => note.id === Number(targetId));

  if (dragIndex === -1 || targetIndex === -1) return;

  const [draggedNote] = notes.splice(dragIndex, 1);
  notes.splice(targetIndex, 0, draggedNote);

  saveNotes();
  renderNotes();
  showToast("Notes reordered");
}

noteForm.addEventListener("submit", (e) => {
  e.preventDefault();

  const title = noteTitle.value;
  const content = noteContent.value;
  const theme = noteTheme.value;
  const reminder = noteReminder.value;

  if (!title.trim() && !content.trim()) return;

  addNote(title, content, selectedColour, theme, reminder);
  resetForm();
});

colourPalette.addEventListener("click", (e) => {
  const colourBtn = e.target.closest(".colour-btn");
  if (!colourBtn) return;

  document.querySelectorAll(".colour-btn").forEach((btn) => {
    btn.classList.remove("selected");
  });

  colourBtn.classList.add("selected");
  selectedColour = colourBtn.dataset.colour;
});

noteTheme.addEventListener("change", () => {
  const selectedTheme = noteTheme.value;

  if (selectedTheme && themeDefaults[selectedTheme]) {
    selectedColour = themeDefaults[selectedTheme].colour;

    document.querySelectorAll(".colour-btn").forEach((btn) => {
      btn.classList.remove("selected");

      if (btn.dataset.colour === selectedColour) {
        btn.classList.add("selected");
      }
    });
  } else {
    selectedColour = "default";

    document.querySelectorAll(".colour-btn").forEach((btn) => {
      btn.classList.remove("selected");
    });

    const defaultBtn = document.querySelector('.colour-btn[data-colour="default"]');
    if (defaultBtn) defaultBtn.classList.add("selected");
  }
});

notesContainer.addEventListener("click", (e) => {
  const noteId = Number(e.target.dataset.id);
  if (!noteId) return;

  if (e.target.classList.contains("move-bin-btn")) {
    moveToBin(noteId);
  }

  if (e.target.classList.contains("restore-btn")) {
    restoreFromBin(noteId);
  }

  if (e.target.classList.contains("permanently-delete-btn")) {
    deleteForever(noteId);
  }
});

notesContainer.addEventListener("dragstart", (e) => {
  const card = e.target.closest(".note-card");
  if (!card || currentView === "bin") return;

  draggedId = card.dataset.id;
  card.classList.add("dragging");
});

notesContainer.addEventListener("dragend", (e) => {
  const card = e.target.closest(".note-card");
  if (card) card.classList.remove("dragging");

  document.querySelectorAll(".note-card").forEach((note) => {
    note.classList.remove("drag-over");
  });
});

notesContainer.addEventListener("dragover", (e) => {
  e.preventDefault();
  const card = e.target.closest(".note-card");
  if (!card || currentView === "bin") return;
  card.classList.add("drag-over");
});

notesContainer.addEventListener("dragleave", (e) => {
  const card = e.target.closest(".note-card");
  if (!card) return;
  card.classList.remove("drag-over");
});

notesContainer.addEventListener("drop", (e) => {
  e.preventDefault();
  const card = e.target.closest(".note-card");
  if (!card || currentView === "bin") return;

  const targetId = card.dataset.id;
  card.classList.remove("drag-over");
  reorderNotes(draggedId, targetId);
});

searchInput.addEventListener("input", () => {
  renderNotes();
});

menuToggle.addEventListener("click", () => {
  const willBeCollapsed = !sidebar.classList.contains("collapsed");
  sidebar.classList.toggle("collapsed");
  saveSidebarState(willBeCollapsed);
});

refreshBtn.addEventListener("click", () => {
  renderNotes();
  showToast("Refreshed");
});

settingsBtn.addEventListener("click", () => {
  const isDark = !document.body.classList.contains("dark");
  document.body.classList.toggle("dark", isDark);
  saveDarkMode(isDark);
  updateThemeIcon();
  showToast(isDark ? "Dark mode on" : "Dark mode off");
});

notesBtn.addEventListener("click", () => {
  currentView = "notes";
  currentLabelFilter = "All";
  setActiveSidebarButton();
  renderNotes();
});

remindersBtn.addEventListener("click", () => {
  currentView = "reminders";
  currentLabelFilter = "All";
  setActiveSidebarButton();
  renderNotes();
});

binBtn.addEventListener("click", () => {
  currentView = "bin";
  currentLabelFilter = "All";
  setActiveSidebarButton();
  renderNotes();
});

labelsBtn.addEventListener("click", () => {
  labelsPanel.classList.toggle("hidden");
  showToast(labelsPanel.classList.contains("hidden") ? "Labels closed" : "Labels opened");
});

closeLabelsBtn.addEventListener("click", () => {
  labelsPanel.classList.add("hidden");
});

applyDarkMode();
applySidebarState();
setActiveSidebarButton();
renderNotes();