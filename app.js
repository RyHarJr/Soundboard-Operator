(function () {
  "use strict";

  var ALL_QUEUE_KEY = "__all__";
  var LOCAL_HELPER_ORIGIN = (window.location && /^https?:$/i.test(window.location.protocol))
    ? window.location.origin
    : "http://127.0.0.1:2255";
  var STORAGE_API_KEY = "soundboard_ryhar_api_key";
  var STORAGE_API_PROMPTED = "soundboard_api_key_prompted";
  var STORAGE_UI_STATE = "soundboard_ui_state_v1";
  var SUPPORTED_AUDIO_RE = /\.(wav|mp3|ogg|m4a|flac|webm|aac)$/i;
  var MAX_LOCAL_UPLOAD_BYTES = 150 * 1024 * 1024;
  var HOTKEY_POOL = [
    "1", "2", "3", "4", "5", "6", "7", "8", "9", "0",
    "Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P",
    "A", "S", "D", "F", "G", "H", "J", "K", "L",
    "Z", "X", "C", "V", "B", "N", "M"
  ];

  var TOAST_DURATIONS = {
    success: 3000,
    info: 4000,
    warning: 5000,
    error: 7000
  };

  var rawConfig = window.SOUNDBOARD_CONFIG || { defaults: {}, sounds: [] };
  var defaults = rawConfig.defaults || {};

  var state = {
    sounds: [],
    configuredCategories: Array.isArray(rawConfig.categories)
      ? rawConfig.categories.map(formatCategoryLabel).filter(Boolean)
      : [],
    selectedType: "all",
    selectedCategory: "all",
    searchQuery: "",
    masterVolume: clamp(Number(defaults.masterVolume ?? 0.85), 0, 1),
    fadeInMs: clamp(Number(defaults.fadeInMs ?? 300), 0, 2000),
    fadeOutMs: clamp(Number(defaults.fadeOutMs ?? 800), 100, 3000),
    testSoundPath: typeof defaults.testSoundPath === "string" ? defaults.testSoundPath : "",
    lastCue: "Ketuk pad untuk mainkan audio",
    objectUrls: [],
    queueOrders: {},
    queueLabels: {},
    viewModes: {},
    queueLoop: true,
    queueModeEnabled: false,
    queueActive: false,
    queueKey: null,
    queueCurrentId: null,
    helperOnline: false,
    helperSupportsUpload: false,
    isDownloading: false,
    importMode: "url",
    selectedLocalFiles: [],
    isUploadingLocal: false,
    localUploadProgressText: "",
    apiKey: "",
    mixerOpen: false,
    mobileToolsOpen: false,
    urlImportOpen: false,
    showUrlBar: true,
    proMode: false,
    keepScreenAwake: true,
    backgroundMode: true,
    desktopLayout: "single",
    splitPaneCategories: ["", "", "", ""],
    urlTargetCategory: "",
    urlTargetType: "sound",
    urlDraftUrl: "",
    urlDraftName: "",
    queueOrderPaths: {},
    padLoopOverrides: {},
    persistedAddedCategories: [],
    persistedDeletedCategories: [],
    persistedDeletedSounds: [],
    pendingDelete: null,
    isDeleting: false,
    isCreatingCategory: false
  };

  var dom = {
    appShell: document.getElementById("app-shell"),
    mobileToolsToggle: document.getElementById("mobile-tools-toggle"),
    mobileToolsToggleLabel: document.getElementById("mobile-tools-toggle-label"),
    mobileToolsDot: document.getElementById("mobile-tools-dot"),
    oledDisplay: document.getElementById("oled-display"),
    oledStatusLabel: document.getElementById("oled-status-label"),
    oledCueText: document.getElementById("oled-cue-text"),
    oledActiveCount: document.getElementById("oled-active-count"),
    oledFadeInfo: document.getElementById("oled-fade-info"),
    loadFolderBtn: document.getElementById("load-folder-btn"),
    folderInput: document.getElementById("folder-input"),
    desktopLayoutSwitcher: document.getElementById("desktop-layout-switcher"),
    layoutButtons: Array.prototype.slice.call(document.querySelectorAll("[data-layout]")),
    controlsToggle: document.getElementById("controls-toggle"),
    mixerPanel: document.getElementById("mixer-panel"),
    settingsModalClose: document.getElementById("settings-modal-close"),
    settingsModalDone: document.getElementById("settings-modal-done"),
    resetMixerBtn: document.getElementById("reset-mixer-btn"),
    settingsSplitConfig: document.getElementById("settings-split-config"),
    proModeBtn: document.getElementById("pro-mode-btn"),
    urlBarVisibilityBtn: document.getElementById("url-bar-visibility-btn"),
    awakePill: document.getElementById("awake-pill"),
    wakeLockBtn: document.getElementById("wake-lock-btn"),
    wakeLockStatusDesc: document.getElementById("wake-lock-status-desc"),
    bgModeBtn: document.getElementById("bg-mode-btn"),
    bgModeStatusDesc: document.getElementById("bg-mode-status-desc"),
    pwaInstallRow: document.getElementById("pwa-install-row"),
    pwaInstallBtn: document.getElementById("pwa-install-btn"),
    settingsApiKeyStatus: document.getElementById("settings-apikey-status"),
    settingsApiKeyBtn: document.getElementById("settings-apikey-btn"),
    resetUiStateBtn: document.getElementById("reset-ui-state-btn"),
    masterVolumeSlider: document.getElementById("master-volume"),
    masterVolumeVal: document.getElementById("master-volume-val"),
    fadeInSlider: document.getElementById("fade-in-ms"),
    fadeInVal: document.getElementById("fade-in-val"),
    fadeOutSlider: document.getElementById("fade-out-ms"),
    fadeOutVal: document.getElementById("fade-out-val"),
    typeButtons: Array.prototype.slice.call(document.querySelectorAll(".seg-btn[data-type]")),
    countAll: document.getElementById("count-all"),
    countEfek: document.getElementById("count-efek"),
    countSound: document.getElementById("count-sound"),
    searchInput: document.getElementById("search-input"),
    searchClearBtn: document.getElementById("search-clear-btn"),
    categoryRail: document.getElementById("category-rail"),
    categoryMobileField: document.getElementById("category-mobile-field"),
    categoryMobileSelect: document.getElementById("category-mobile-select"),
    categoryMobileTrigger: document.getElementById("category-mobile-trigger"),
    categoryMobileValue: document.getElementById("category-mobile-value"),
    categoryMobileCount: document.getElementById("category-mobile-count"),
    categoryMobileMenu: document.getElementById("category-mobile-menu"),
    queueModeBtn: document.getElementById("queue-mode-btn"),
    queuePanel: document.getElementById("queue-panel"),
    queueTitle: document.getElementById("queue-title"),
    queueSubtitle: document.getElementById("queue-subtitle"),
    queuePlayBtn: document.getElementById("queue-play-btn"),
    queuePlayLabel: document.getElementById("queue-play-label"),
    queuePrevBtn: document.getElementById("queue-prev-btn"),
    queueNextBtn: document.getElementById("queue-next-btn"),
    queueLoopBtn: document.getElementById("queue-loop-btn"),
    queueViewBtn: document.getElementById("queue-view-btn"),
    queueViewLabel: document.getElementById("queue-view-label"),
    queueOpenBtn: document.getElementById("queue-open-btn"),
    queueOpenLabel: document.getElementById("queue-open-label"),
    urlImportBar: document.getElementById("url-import-bar"),
    urlImportToggle: document.getElementById("url-import-toggle"),
    urlImportToggleLabel: document.getElementById("url-import-toggle-label"),
    urlTargetLabel: document.getElementById("url-target-label"),
    helperStatusPill: document.getElementById("helper-status-pill"),
    helperStatusText: document.getElementById("helper-status-text"),
    urlImportForm: document.getElementById("url-import-form"),
    importModeButtons: Array.prototype.slice.call(document.querySelectorAll("[data-import-mode]")),
    urlFieldWrap: document.getElementById("url-field-wrap"),
    urlInput: document.getElementById("url-input"),
    localFileField: document.getElementById("local-file-field"),
    localFileInput: document.getElementById("local-file-input"),
    localFileDropzone: document.getElementById("local-file-dropzone"),
    localFileTrigger: document.getElementById("local-file-trigger"),
    localFileLabel: document.getElementById("local-file-label"),
    localFileMeta: document.getElementById("local-file-meta"),
    localFileClear: document.getElementById("local-file-clear"),
    localUploadOfflineNote: document.getElementById("local-upload-offline-note"),
    urlNameInput: document.getElementById("url-name-input"),
    urlCategoryField: document.getElementById("url-category-field"),
    urlCategorySelect: document.getElementById("url-category-select"),
    urlCategoryTrigger: document.getElementById("url-category-trigger"),
    urlCategoryValue: document.getElementById("url-category-value"),
    urlCategoryMenu: document.getElementById("url-category-menu"),
    urlTypeField: document.getElementById("url-type-field"),
    urlTypeSelect: document.getElementById("url-type-select"),
    urlTypeTrigger: document.getElementById("url-type-trigger"),
    urlTypeValue: document.getElementById("url-type-value"),
    urlTypeMenu: document.getElementById("url-type-menu"),
    urlSubmitBtn: document.getElementById("url-submit-btn"),
    urlSubmitIcon: document.getElementById("url-submit-icon"),
    urlSubmitLabel: document.getElementById("url-submit-label"),
    urlInlineAlert: document.getElementById("url-inline-alert"),
    urlInlineAlertText: document.getElementById("url-inline-alert-text"),
    apiKeyOpenBtn: document.getElementById("api-key-open-btn"),
    apiKeyPillText: document.getElementById("api-key-pill-text"),
    apiKeyModal: document.getElementById("api-key-modal"),
    apiKeyModalClose: document.getElementById("api-key-modal-close"),
    apiKeyForm: document.getElementById("api-key-form"),
    apiKeyInput: document.getElementById("api-key-input"),
    apiKeyToggleVis: document.getElementById("api-key-toggle-vis"),
    apiKeyInlineAlert: document.getElementById("api-key-inline-alert"),
    apiKeyInlineAlertText: document.getElementById("api-key-inline-alert-text"),
    apiKeyClearBtn: document.getElementById("api-key-clear-btn"),
    apiKeySkipBtn: document.getElementById("api-key-skip-btn"),
    apiKeySaveBtn: document.getElementById("api-key-save-btn"),
    deleteCategoryBtn: document.getElementById("delete-category-btn"),
    deleteCategoryLabel: document.getElementById("delete-category-label"),
    deleteConfirmModal: document.getElementById("delete-confirm-modal"),
    deleteModalClose: document.getElementById("delete-modal-close"),
    deleteConfirmTitle: document.getElementById("delete-confirm-title"),
    deleteConfirmDesc: document.getElementById("delete-confirm-desc"),
    deleteOfflineNote: document.getElementById("delete-offline-note"),
    deleteConfirmAlert: document.getElementById("delete-confirm-alert"),
    deleteConfirmAlertText: document.getElementById("delete-confirm-alert-text"),
    deleteCancelBtn: document.getElementById("delete-cancel-btn"),
    deleteConfirmBtn: document.getElementById("delete-confirm-btn"),
    addCategoryBtn: document.getElementById("add-category-btn"),
    splitAddCategoryBtn: document.getElementById("split-add-category-btn"),
    createCategoryModal: document.getElementById("create-category-modal"),
    createCategoryClose: document.getElementById("create-category-close"),
    createCategoryForm: document.getElementById("create-category-form"),
    newCategoryInput: document.getElementById("new-category-input"),
    createCatOfflineNote: document.getElementById("create-cat-offline-note"),
    createCategoryAlert: document.getElementById("create-category-alert"),
    createCategoryAlertText: document.getElementById("create-category-alert-text"),
    createCategoryCancel: document.getElementById("create-category-cancel"),
    createCategorySave: document.getElementById("create-category-save"),
    splitDesk: document.getElementById("split-desk"),
    soundGrid: document.getElementById("sound-grid"),
    emptyState: document.getElementById("empty-state"),
    emptyTitle: document.getElementById("empty-title"),
    emptyDesc: document.getElementById("empty-desc"),
    resetFilterBtn: document.getElementById("reset-filter-btn"),
    spaceMasterBtn: document.getElementById("space-master-btn"),
    spaceBtnTitle: document.getElementById("space-btn-title"),
    spaceBtnSub: document.getElementById("space-btn-sub"),
    proDockControls: document.getElementById("pro-dock-controls"),
    proSettingsBtn: document.getElementById("pro-settings-btn"),
    proExitBtn: document.getElementById("pro-exit-btn"),
    toastContainer: document.getElementById("toast-container")
  };

  var padElements = new Map();
  var dynamicHardwareSelects = [];
  var voices = new Map();
  var voiceSeq = 0;
  var rafId = null;
  var bgTickTimerId = null;
  var wakeLockSentinel = null;
  var silentKeepAliveUrl = null;
  var keepAliveAudio = null;
  var keepAlivePlaying = false;
  var deferredInstallPrompt = null;
  var hasUserGesture = false;
  var isIOSDevice = typeof navigator !== "undefined" && (
    /iPad|iPhone|iPod/i.test(navigator.userAgent || "") ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
  var audioDeckPool = [];
  var toastQueue = [];
  var activeToastCount = 0;

  // =========================================
  // Utilities
  // =========================================
  function clamp(val, min, max) {
    if (Number.isNaN(val)) return min;
    return Math.min(max, Math.max(min, val));
  }

  function extractDefaultName(filePath) {
    var normalized = String(filePath || "").replace(/\\/g, "/");
    var segments = normalized.split("/");
    var filename = segments[segments.length - 1] || "Untitled Sound";
    var base = filename.replace(/\.[^/.]+$/, "");
    var spaced = base.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
    if (!spaced) return "Untitled Sound";

    if (spaced === spaced.toLowerCase()) {
      return spaced.replace(/\b\w/g, function (c) {
        return c.toUpperCase();
      });
    }
    return spaced;
  }

  function extractFolderName(filePath) {
    var normalized = String(filePath || "").replace(/\\/g, "/");
    var segments = normalized.split("/");
    if (segments.length >= 2) {
      return segments[segments.length - 2];
    }
    return "";
  }

  function formatSeconds(ms) {
    return (ms / 1000).toFixed(1) + "s";
  }

  function formatCategoryLabel(raw) {
    var str = String(raw || "Umum").trim();
    if (!str) return "Umum";
    if (str === str.toLowerCase()) {
      return str.replace(/\b\w/g, function (c) {
        return c.toUpperCase();
      });
    }
    return str;
  }

  function normalizeSoundEntries(rawSounds) {
    return (rawSounds || []).map(function (entry, idx) {
      var type = String(entry.type || "efek").toLowerCase() === "sound" ? "sound" : "efek";
      var category = formatCategoryLabel(entry.category || "Umum");
      var key = entry.key ? String(entry.key).toUpperCase() : "";
      var displayName = entry.name ? String(entry.name).trim() : extractDefaultName(entry.path);
      return {
        id: "pad-" + idx,
        path: entry.path,
        name: displayName,
        type: type,
        category: category,
        key: key,
        loop: Boolean(entry.loop),
        folderName: extractFolderName(entry.path)
      };
    });
  }

  // =========================================
  // Toast Manager (alert-notification-design)
  // =========================================
  function getToastIconSvg(kind) {
    switch (kind) {
      case "success":
        return '<svg class="toast-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>';
      case "error":
        return '<svg class="toast-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>';
      case "warning":
        return '<svg class="toast-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>';
      default:
        return '<svg class="toast-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>';
    }
  }

  function showToast(kind, message) {
    var safeKind = TOAST_DURATIONS[kind] ? kind : "info";
    if (activeToastCount >= 3) {
      toastQueue.push({ kind: safeKind, message: message });
      return;
    }
    renderToast(safeKind, message);
  }

  function renderToast(kind, message) {
    activeToastCount += 1;
    var el = document.createElement("div");
    el.className = "toast toast-" + kind;
    el.setAttribute("role", kind === "error" ? "alert" : "status");

    var iconWrap = document.createElement("span");
    iconWrap.innerHTML = getToastIconSvg(kind);

    var msgEl = document.createElement("span");
    msgEl.className = "toast-message";
    msgEl.textContent = message;

    var closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "toast-close";
    closeBtn.setAttribute("aria-label", "Tutup notifikasi");
    closeBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';

    el.appendChild(iconWrap.firstChild);
    el.appendChild(msgEl);
    el.appendChild(closeBtn);
    dom.toastContainer.appendChild(el);

    var closed = false;
    var timerId = null;

    function dismiss() {
      if (closed) return;
      closed = true;
      if (timerId) window.clearTimeout(timerId);
      el.classList.add("is-leaving");
      window.setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
        activeToastCount = Math.max(0, activeToastCount - 1);
        if (toastQueue.length > 0) {
          var next = toastQueue.shift();
          renderToast(next.kind, next.message);
        }
      }, 180);
    }

    closeBtn.addEventListener("click", dismiss);
    timerId = window.setTimeout(dismiss, TOAST_DURATIONS[kind] || 4000);
  }

  // =========================================
  // Audio Fade Engine (100% file:// friendly)
  // =========================================
  function cosineEaseIn(t) {
    return 0.5 - 0.5 * Math.cos(Math.PI * clamp(t, 0, 1));
  }

  function cosineEaseOut(t) {
    return 0.5 + 0.5 * Math.cos(Math.PI * clamp(t, 0, 1));
  }

  function equalPowerIn(t) {
    return Math.sin(clamp(t, 0, 1) * Math.PI * 0.5);
  }

  function equalPowerOut(t) {
    return Math.cos(clamp(t, 0, 1) * Math.PI * 0.5);
  }

  function getLoopCrossfadeMs(durationMs) {
    var preferred = Math.min(4000, Math.max(2000, state.fadeOutMs * 1.5, state.fadeInMs * 1.5));
    if (!durationMs || durationMs <= 0) return preferred;
    return Math.max(150, Math.min(preferred, durationMs * 0.35));
  }

  function applyVoiceVolume(voice) {
    var vol = clamp(voice.currentGain * state.masterVolume, 0, 1);
    if (voice.audio) {
      voice.audio.volume = vol;
    } else if (voice.onGainChange) {
      voice.onGainChange(vol);
    }
  }

  function stopTickLoop() {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (bgTickTimerId !== null) {
      window.clearInterval(bgTickTimerId);
      bgTickTimerId = null;
    }
  }

  function ensureLoopRunning() {
    if (voices.size === 0) {
      stopTickLoop();
      return;
    }

    if (typeof document !== "undefined" && document.hidden) {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (bgTickTimerId === null) {
        bgTickTimerId = window.setInterval(function () {
          tickVoices(performance.now());
        }, 80);
      }
      return;
    }

    if (bgTickTimerId !== null) {
      window.clearInterval(bgTickTimerId);
      bgTickTimerId = null;
    }
    if (rafId === null) {
      rafId = window.requestAnimationFrame(function (ts) {
        rafId = null;
        tickVoices(ts);
      });
    }
  }

  function ensureAudioDeckPool() {
    if (audioDeckPool.length > 0 || typeof Audio !== "function") return;
    for (var i = 0; i < 2; i += 1) {
      audioDeckPool.push({
        audio: new Audio(),
        inUse: false,
        unlocked: false,
        unlockToken: 0,
        ephemeral: false
      });
    }
  }

  function unlockAudioDecks() {
    ensureAudioDeckPool();
    if (audioDeckPool.length === 0) return;
    var silentUrl = getSilentKeepAliveUrl();
    audioDeckPool.forEach(function (deck) {
      if (deck.inUse || deck.unlocked) return;
      deck.unlockToken += 1;
      var token = deck.unlockToken;
      var el = deck.audio;
      try {
        el.src = silentUrl;
        el.loop = false;
        el.preload = "auto";
        el.volume = 0;
        var p = el.play();
        if (p && typeof p.then === "function") {
          p.then(function () {
            deck.unlocked = true;
            if (!deck.inUse && deck.unlockToken === token) {
              try {
                el.pause();
                el.currentTime = 0;
              } catch (_err) {}
            }
          }).catch(function () {});
        } else {
          deck.unlocked = true;
          if (!deck.inUse && deck.unlockToken === token) {
            try {
              el.pause();
              el.currentTime = 0;
            } catch (_err) {}
          }
        }
      } catch (_err) {}
    });
  }

  function acquireAudioDeck(path) {
    ensureAudioDeckPool();
    var deck = audioDeckPool.find(function (d) {
      return !d.inUse;
    });
    if (!deck) {
      deck = {
        audio: new Audio(),
        inUse: true,
        unlocked: false,
        unlockToken: 0,
        ephemeral: true
      };
    } else {
      deck.inUse = true;
      deck.unlockToken += 1;
    }

    var el = deck.audio;
    el.onended = null;
    el.onerror = null;
    el.ontimeupdate = null;
    el.loop = false;
    el.preload = "auto";
    if (path) {
      el.src = path;
    }
    return deck;
  }

  function releaseAudioDeck(deck) {
    if (!deck) return;
    var el = deck.audio;
    if (el) {
      el.onended = null;
      el.onerror = null;
      el.ontimeupdate = null;
      el.loop = false;
      try {
        el.pause();
        el.currentTime = 0;
      } catch (_err) {
        // Ignore media reset errors
      }
    }
    if (!deck.ephemeral) {
      deck.inUse = false;
    }
  }

  function releasePreloadedDeck(voice) {
    if (!voice || !voice.preloadedDeck) return;
    releaseAudioDeck(voice.preloadedDeck);
    voice.preloadedDeck = null;
    voice.preloadedForSoundId = null;
  }

  function beginVoiceFadeOut(voice, customDurationMs, useEqualPower) {
    if (voice.state === "fading-out") return;
    var now = performance.now();
    var targetFade = typeof customDurationMs === "number" ? customDurationMs : state.fadeOutMs;
    voice.state = "fading-out";
    voice.fadeStartTime = now;
    voice.fadeStartGain = voice.currentGain;
    voice.fadeDurationMs = Math.max(40, targetFade);
    voice.useEqualPowerOut = Boolean(useEqualPower);
    if (voice.audio) {
      voice.audio.loop = false;
    }
    releasePreloadedDeck(voice);
    ensureLoopRunning();
  }

  function destroyVoice(voice) {
    voices.delete(voice.id);
    releasePreloadedDeck(voice);
    if (voice.audioDeck) {
      releaseAudioDeck(voice.audioDeck);
      voice.audioDeck = null;
      voice.audio = null;
    } else if (voice.audio) {
      voice.audio.onended = null;
      voice.audio.onerror = null;
      voice.audio.ontimeupdate = null;
      voice.audio.loop = false;
      try {
        voice.audio.pause();
        voice.audio.currentTime = 0;
      } catch (_err) {
        // Ignore media reset errors
      }
    }
    if (voice.onStop) {
      voice.onStop();
    }
    if (state.queueActive && voice.isQueueVoice && !voice.hasSpawnedLoopSuccessor) {
      var anyOtherQueue = false;
      voices.forEach(function (v) {
        if (v.isQueueVoice && !v.isSuperseded) anyOtherQueue = true;
      });
      if (!anyOtherQueue) {
        state.queueActive = false;
        state.queueKey = null;
        state.queueCurrentId = null;
      }
    }
    if (voices.size === 0 && state.backgroundMode && hasUserGesture && !isIOSDevice) {
      startBackgroundKeepAlive();
    }
    syncPadVisuals(voice.soundId);
    syncGlobalStatusUI();
    syncQueuePanelUI();
  }

  function getViewQueueKey() {
    if (state.selectedCategory === "all") return ALL_QUEUE_KEY;
    return String(state.selectedCategory || "").toLowerCase();
  }

  function getViewMode(qKey) {
    if (!state.queueModeEnabled) return "grid";
    if (state.viewModes[qKey]) return state.viewModes[qKey];
    return qKey === ALL_QUEUE_KEY ? "grid" : "queue";
  }

  function rebuildQueues() {
    var orders = {};
    var labels = {};
    orders[ALL_QUEUE_KEY] = [];
    labels[ALL_QUEUE_KEY] = "Semua Sound";

    state.sounds.forEach(function (s) {
      orders[ALL_QUEUE_KEY].push(s.id);
      var catKey = String(s.category || "Umum").toLowerCase();
      if (!orders[catKey]) {
        orders[catKey] = [];
        labels[catKey] = s.category || "Umum";
      }
      orders[catKey].push(s.id);
    });

    (state.configuredCategories || []).forEach(function (catName) {
      var catKey = String(catName || "").toLowerCase();
      if (catKey && !orders[catKey]) {
        orders[catKey] = [];
        labels[catKey] = catName;
      }
    });

    state.queueOrders = orders;
    state.queueLabels = labels;

    Object.keys(orders).forEach(function (qKey) {
      var savedPaths = state.queueOrderPaths && state.queueOrderPaths[qKey];
      if (!Array.isArray(savedPaths) || savedPaths.length === 0) return;

      var pathToIds = {};
      orders[qKey].forEach(function (sid) {
        var snd = getSoundById(sid);
        if (snd && snd.path) {
          if (!pathToIds[snd.path]) pathToIds[snd.path] = [];
          pathToIds[snd.path].push(sid);
        }
      });

      var reordered = [];
      var used = new Set();
      savedPaths.forEach(function (p) {
        var bucket = pathToIds[p];
        if (bucket) {
          bucket.forEach(function (sid) {
            if (!used.has(sid)) {
              used.add(sid);
              reordered.push(sid);
            }
          });
        }
      });

      orders[qKey].forEach(function (sid) {
        if (!used.has(sid)) {
          reordered.push(sid);
        }
      });

      orders[qKey] = reordered;
    });

    if (state.queueKey && !orders[state.queueKey]) {
      state.queueKey = null;
      state.queueCurrentId = null;
      state.queueActive = false;
    } else if (state.queueKey && state.queueCurrentId && orders[state.queueKey].indexOf(state.queueCurrentId) === -1) {
      state.queueCurrentId = null;
      state.queueActive = false;
    }
  }

  function getQueueIds(qKey) {
    return (state.queueOrders[qKey] || []).slice();
  }

  function getQueueIndex(qKey, soundId) {
    var ids = state.queueOrders[qKey];
    return ids ? ids.indexOf(soundId) : -1;
  }

  function getSoundById(soundId) {
    return state.sounds.find(function (s) {
      return s.id === soundId;
    }) || null;
  }

  function getNextQueueSound(qKey, currentSoundId) {
    var ids = state.queueOrders[qKey] || [];
    var len = ids.length;
    if (len === 0) return null;
    var idx = ids.indexOf(currentSoundId);
    if (idx === -1) return getSoundById(ids[0]);
    if (idx + 1 < len) return getSoundById(ids[idx + 1]);
    if (state.queueLoop && len > 1) return getSoundById(ids[0]);
    return null;
  }

  function getPrevQueueSound(qKey, currentSoundId) {
    var ids = state.queueOrders[qKey] || [];
    var len = ids.length;
    if (len === 0) return null;
    var idx = ids.indexOf(currentSoundId);
    if (idx <= 0) {
      return getSoundById(ids[state.queueLoop ? len - 1 : 0]);
    }
    return getSoundById(ids[idx - 1]);
  }

  function moveQueueItem(qKey, soundId, delta) {
    var ids = state.queueOrders[qKey];
    if (!ids) return;
    var idx = ids.indexOf(soundId);
    if (idx === -1) return;
    var targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= ids.length) return;

    var nextOrder = ids.slice();
    var moved = nextOrder[idx];
    nextOrder[idx] = nextOrder[targetIdx];
    nextOrder[targetIdx] = moved;
    state.queueOrders[qKey] = nextOrder;

    state.queueOrderPaths[qKey] = nextOrder.map(function (sid) {
      var snd = getSoundById(sid);
      return snd && snd.path && String(snd.path).indexOf("blob:") !== 0 ? snd.path : "";
    }).filter(Boolean);

    // Clear stale preloaded track if upcoming queue order changed
    voices.forEach(function (v) {
      if (v.isQueueVoice && v.queueKey === qKey) {
        releasePreloadedDeck(v);
      }
    });

    saveUiState();
    renderGrid();
    syncQueuePanelUI();
  }

  function getAutoNextTarget(voice) {
    if (voice.loop && voice.soundId) {
      return getSoundById(voice.soundId);
    }
    if (voice.isQueueVoice && state.queueActive && voice.queueKey) {
      return getNextQueueSound(voice.queueKey, voice.soundId);
    }
    return null;
  }

  function transitionVoiceInPlace(voice, target) {
    if (!voice || !voice.audio || !target || !target.path) return false;
    var audio = voice.audio;
    var oldSoundId = voice.soundId;
    var isSameTrack = voice.path === target.path;
    var nextIsQueue = Boolean(voice.isQueueVoice && state.queueActive && voice.queueKey);
    var nextQueueKey = nextIsQueue ? voice.queueKey : null;
    var nextLoop = Boolean(target.loop);
    var isHidden = Boolean(typeof document !== "undefined" && document.hidden);

    voice.transitionSeq = (voice.transitionSeq || 0) + 1;
    var currentTransitionSeq = voice.transitionSeq;

    voice.soundId = target.id;
    voice.path = target.path;
    voice.label = target.name;
    voice.type = target.type || "efek";
    voice.loop = nextLoop;
    voice.isQueueVoice = nextIsQueue;
    voice.queueKey = nextQueueKey;
    voice.hasSpawnedLoopSuccessor = false;
    voice.isLoopHandover = false;
    voice.isSuperseded = false;
    releasePreloadedDeck(voice);

    if (isHidden) {
      voice.state = "playing";
      voice.currentGain = 1;
      voice.fadeInMsOverride = 0;
      voice.useEqualPowerIn = false;
    } else {
      var fadeInTarget = state.fadeInMs;
      voice.state = fadeInTarget > 15 ? "fading-in" : "playing";
      voice.currentGain = fadeInTarget > 15 ? 0 : 1;
      voice.fadeStartTime = performance.now();
      voice.fadeStartGain = 0;
      voice.fadeDurationMs = fadeInTarget;
      voice.fadeInMsOverride = null;
      voice.useEqualPowerIn = false;
    }

    if (nextIsQueue) {
      state.queueCurrentId = target.id;
      var qPos = getQueueIndex(nextQueueKey, target.id);
      var qLabel = state.queueLabels[nextQueueKey] || "";
      state.lastCue = "Antrian " + qLabel + " #" + (qPos + 1) + ": " + target.name + (nextLoop ? " (Loop)" : "");
    } else {
      state.lastCue = target.name + (nextLoop ? " (Loop)" : "");
    }

    audio.loop = Boolean(isHidden && nextLoop);
    audio.preload = "auto";
    applyVoiceVolume(voice);

    if (isSameTrack) {
      try {
        audio.currentTime = 0;
      } catch (_err) {}
    } else {
      audio.src = target.path;
    }

    syncPadVisuals(oldSoundId);
    if (target.id !== oldSoundId) {
      syncPadVisuals(target.id);
    }
    syncGlobalStatusUI();
    syncQueuePanelUI();
    ensureLoopRunning();

    var retriedOnCanPlay = false;
    function handleInPlacePlayError(err) {
      if (err && err.name === "AbortError") return;
      if (!voices.has(voice.id) || voice.transitionSeq !== currentTransitionSeq) return;
      if (!retriedOnCanPlay && audio.readyState < 3 && typeof audio.addEventListener === "function") {
        retriedOnCanPlay = true;
        var onCanPlayRetry = function () {
          audio.removeEventListener("canplay", onCanPlayRetry);
          if (!voices.has(voice.id) || voice.transitionSeq !== currentTransitionSeq) return;
          try {
            var retryP = audio.play();
            if (retryP && typeof retryP.catch === "function") {
              retryP.catch(function (retryErr) {
                if (retryErr && retryErr.name === "AbortError") return;
                if (voices.has(voice.id) && voice.transitionSeq === currentTransitionSeq) {
                  destroyVoice(voice);
                  showToast("error", "Gagal memutar " + voice.label + ". Pastikan file audio tersedia.");
                }
              });
            }
          } catch (_retryErr) {
            if (voices.has(voice.id) && voice.transitionSeq === currentTransitionSeq) {
              destroyVoice(voice);
            }
          }
        };
        audio.addEventListener("canplay", onCanPlayRetry);
        return;
      }
      destroyVoice(voice);
      showToast("error", "Gagal memutar " + voice.label + ". Pastikan file audio tersedia.");
    }

    try {
      var playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(handleInPlacePlayError);
      }
    } catch (syncErr) {
      handleInPlacePlayError(syncErr);
    }

    return true;
  }

  function startLoopHandover(voice, remainingMs) {
    if (voice.hasSpawnedLoopSuccessor || voice.state === "fading-out") {
      return;
    }
    var target = getAutoNextTarget(voice);
    if (!target || !target.path) {
      return;
    }

    if (typeof document !== "undefined" && document.hidden) {
      transitionVoiceInPlace(voice, target);
      return;
    }

    voice.hasSpawnedLoopSuccessor = true;
    voice.isLoopHandover = true;

    var dur = voice.getDurationMs ? voice.getDurationMs() : 0;
    var targetXfade = dur > 0 ? getLoopCrossfadeMs(dur) : 2000;
    var xfadeMs = dur > 0
      ? Math.max(150, Math.min(remainingMs > 0 ? remainingMs : targetXfade, targetXfade))
      : 2000;

    var preloadedDeck = voice.preloadedForSoundId === target.id ? voice.preloadedDeck : null;
    if (preloadedDeck) {
      voice.preloadedDeck = null;
      voice.preloadedForSoundId = null;
    } else {
      releasePreloadedDeck(voice);
    }

    var nextIsQueue = Boolean(voice.isQueueVoice && state.queueActive && voice.queueKey);
    var nextQueueKey = nextIsQueue ? voice.queueKey : null;
    var nextLoop = Boolean(target.loop);
    if (nextIsQueue) {
      state.queueCurrentId = target.id;
      var qPos = getQueueIndex(nextQueueKey, target.id);
      var qLabel = state.queueLabels[nextQueueKey] || "";
      state.lastCue = "Antrian " + qLabel + " #" + (qPos + 1) + ": " + target.name + (nextLoop ? " (Loop)" : "");
    }

    startAudioVoice({
      soundId: target.id,
      path: target.path,
      label: target.name,
      type: target.type,
      loop: nextLoop,
      isQueueVoice: nextIsQueue,
      queueKey: nextQueueKey,
      isTest: false,
      preloadedDeck: preloadedDeck,
      fadeInMsOverride: xfadeMs,
      useEqualPowerIn: true
    });

    beginVoiceFadeOut(voice, xfadeMs, true);
    if (voice.soundId && voice.soundId !== target.id) {
      syncPadVisuals(voice.soundId);
    }
    syncQueuePanelUI();
  }

  function checkVoiceLoopHandover(voice) {
    if ((!voice.loop && !voice.isQueueVoice) || voice.hasSpawnedLoopSuccessor || voice.state === "fading-out") {
      return;
    }
    var target = getAutoNextTarget(voice);
    if (!target || !target.path) {
      return;
    }

    if (typeof document !== "undefined" && document.hidden) {
      if (voice.loop && voice.audio) {
        voice.audio.loop = true;
        releasePreloadedDeck(voice);
        return;
      }
      if (!voice.loop && voice.isQueueVoice) {
        releasePreloadedDeck(voice);
        if (voice.audio && voice.audio.ended) {
          transitionVoiceInPlace(voice, target);
        }
        return;
      }
    }

    var durationMs = voice.getDurationMs ? voice.getDurationMs() : 0;
    if (durationMs <= 0) return;

    var elapsedPlayMs = voice.getElapsedMs ? voice.getElapsedMs() : 0;
    var remainingMs = durationMs - elapsedPlayMs;
    var crossfadeMs = getLoopCrossfadeMs(durationMs);

    if (voice.preloadedDeck && voice.preloadedForSoundId !== target.id) {
      releasePreloadedDeck(voice);
    }

    if (!voice.preloadedDeck && remainingMs <= crossfadeMs + 3500 && remainingMs > crossfadeMs) {
      var nextDeck = acquireAudioDeck(target.path);
      nextDeck.audio.preload = "auto";
      nextDeck.audio.volume = 0;
      nextDeck.audio.load();
      voice.preloadedDeck = nextDeck;
      voice.preloadedForSoundId = target.id;
    }

    if (remainingMs <= crossfadeMs) {
      startLoopHandover(voice, remainingMs);
    }
  }

  function tickVoices(now) {
    var toDestroy = [];

    voices.forEach(function (voice) {
      var durationMs = voice.getDurationMs ? voice.getDurationMs() : 0;
      var elapsedPlayMs = voice.getElapsedMs ? voice.getElapsedMs() : 0;

      if (voice.state === "fading-in") {
        var effectiveIn = typeof voice.fadeInMsOverride === "number" ? voice.fadeInMsOverride : state.fadeInMs;
        if (durationMs > 0) {
          effectiveIn = Math.min(effectiveIn, durationMs * 0.45);
        }
        if (effectiveIn <= 15) {
          voice.currentGain = 1;
          voice.state = "playing";
        } else {
          var tIn = (now - voice.fadeStartTime) / effectiveIn;
          if (tIn >= 1) {
            voice.currentGain = 1;
            voice.state = "playing";
          } else {
            voice.currentGain = voice.useEqualPowerIn ? equalPowerIn(tIn) : cosineEaseIn(tIn);
          }
        }
      }

      if (voice.state === "playing" || voice.state === "fading-in") {
        var autoTarget = getAutoNextTarget(voice);
        if (autoTarget) {
          checkVoiceLoopHandover(voice);
        } else if (durationMs > 0) {
          var remainingMs = durationMs - elapsedPlayMs;
          var autoFadeOut = Math.min(state.fadeOutMs, durationMs * 0.45);
          if (autoFadeOut > 40 && remainingMs <= autoFadeOut && remainingMs > 0) {
            beginVoiceFadeOut(voice, Math.max(40, remainingMs));
          } else if (remainingMs <= 0) {
            toDestroy.push(voice);
            return;
          }
        }
      }

      if (voice.state === "fading-out") {
        var tOut = (now - voice.fadeStartTime) / Math.max(40, voice.fadeDurationMs);
        if (tOut >= 1) {
          voice.currentGain = 0;
          applyVoiceVolume(voice);
          toDestroy.push(voice);
          return;
        }
        voice.currentGain = voice.fadeStartGain * (voice.useEqualPowerOut ? equalPowerOut(tOut) : cosineEaseOut(tOut));
      }

      applyVoiceVolume(voice);
      if (!voice.isTest) {
        syncPadProgress(voice.soundId);
      }
    });

    for (var i = 0; i < toDestroy.length; i += 1) {
      destroyVoice(toDestroy[i]);
    }

    if (voices.size > 0) {
      ensureLoopRunning();
    } else {
      stopTickLoop();
      syncAllPadMetersReset();
      syncGlobalStatusUI();
    }
  }

  function startAudioVoice(opts) {
    stopBackgroundKeepAlive();
    var deck = opts.preloadedDeck || acquireAudioDeck(opts.path);
    var audio = deck.audio;
    deck.unlocked = true;

    var isHidden = Boolean(typeof document !== "undefined" && document.hidden);
    audio.preload = "auto";
    audio.loop = Boolean(isHidden && opts.loop);
    audio.volume = 0;

    var fadeInTarget = isHidden
      ? 0
      : (typeof opts.fadeInMsOverride === "number" ? opts.fadeInMsOverride : state.fadeInMs);
    var id = "voice-" + (++voiceSeq);
    var now = performance.now();
    var voice = {
      id: id,
      soundId: opts.soundId || null,
      path: opts.path,
      label: opts.label,
      type: opts.type || "efek",
      loop: Boolean(opts.loop),
      isQueueVoice: Boolean(opts.isQueueVoice),
      queueKey: opts.queueKey || null,
      isTest: Boolean(opts.isTest),
      audioDeck: deck,
      audio: audio,
      state: fadeInTarget > 15 ? "fading-in" : "playing",
      currentGain: fadeInTarget > 15 ? 0 : 1,
      fadeStartTime: now,
      fadeStartGain: 0,
      fadeDurationMs: fadeInTarget,
      fadeInMsOverride: isHidden ? 0 : (typeof opts.fadeInMsOverride === "number" ? opts.fadeInMsOverride : null),
      useEqualPowerIn: Boolean(!isHidden && opts.useEqualPowerIn),
      useEqualPowerOut: false,
      hasSpawnedLoopSuccessor: false,
      isLoopHandover: false,
      isSuperseded: false,
      transitionSeq: 0,
      preloadedDeck: null,
      preloadedForSoundId: null,
      getDurationMs: function () {
        return Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration * 1000 : 0;
      },
      getElapsedMs: function () {
        return (audio.currentTime || 0) * 1000;
      }
    };

    voices.set(id, voice);
    applyVoiceVolume(voice);
    syncPadVisuals(voice.soundId);
    syncGlobalStatusUI();
    ensureLoopRunning();

    audio.ontimeupdate = function () {
      if (!voices.has(id)) return;
      if (typeof document !== "undefined" && document.hidden && (voice.state === "fading-in" || voice.state === "fading-out")) {
        tickVoices(performance.now());
      }
      if (voices.has(id) && (voice.loop || voice.isQueueVoice)) {
        checkVoiceLoopHandover(voice);
      }
    };

    audio.onended = function () {
      if (!voices.has(id)) return;
      if ((voice.loop || voice.isQueueVoice) && !voice.hasSpawnedLoopSuccessor && voice.state !== "fading-out") {
        var autoTarget = getAutoNextTarget(voice);
        if (autoTarget && autoTarget.path && transitionVoiceInPlace(voice, autoTarget)) {
          return;
        }
      }
      destroyVoice(voice);
    };

    audio.onerror = function () {
      var errPath = voice.path;
      if (voices.has(id)) {
        destroyVoice(voice);
      }
      if (opts.onError) {
        opts.onError();
      } else {
        showToast("error", "File audio gagal diputar: " + errPath);
      }
    };

    var playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(function (err) {
        if (err && err.name === "AbortError") return;
        var errLabel = voice.label;
        if (voices.has(id)) {
          destroyVoice(voice);
        }
        if (opts.onError) {
          opts.onError();
        } else {
          showToast("error", "Gagal memutar " + errLabel + ". Pastikan file audio tersedia.");
        }
      });
    }

    return voice;
  }

  function playFallbackOscillatorChime() {
    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      showToast("error", "Audio Test gagal dijalankan di browser ini.");
      return;
    }

    var ctx = new AudioCtx();
    var masterGain = ctx.createGain();
    masterGain.gain.value = 0;
    masterGain.connect(ctx.destination);

    var notes = [523.25, 659.25, 783.99, 1046.5];
    var nowCtx = ctx.currentTime;
    var totalDurationSec = 1.9;
    var oscList = [];

    notes.forEach(function (freq, idx) {
      var osc = ctx.createOscillator();
      var noteGain = ctx.createGain();
      var startAt = nowCtx + idx * 0.16;
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, startAt);
      noteGain.gain.setValueAtTime(0.0001, startAt);
      noteGain.gain.exponentialRampToValueAtTime(0.28, startAt + 0.02);
      noteGain.gain.exponentialRampToValueAtTime(0.001, startAt + 1.15);
      osc.connect(noteGain);
      noteGain.connect(masterGain);
      osc.start(startAt);
      osc.stop(startAt + 1.25);
      oscList.push(osc);
    });

    var id = "voice-" + (++voiceSeq);
    var startPerf = performance.now();
    var voice = {
      id: id,
      soundId: null,
      label: "Audio Test (Synth)",
      type: "system",
      isTest: true,
      isSuperseded: false,
      audio: null,
      state: state.fadeInMs > 15 ? "fading-in" : "playing",
      currentGain: state.fadeInMs > 15 ? 0 : 1,
      fadeStartTime: startPerf,
      fadeStartGain: 0,
      fadeDurationMs: state.fadeInMs,
      getDurationMs: function () {
        return totalDurationSec * 1000;
      },
      getElapsedMs: function () {
        return performance.now() - startPerf;
      },
      onGainChange: function (vol) {
        try {
          masterGain.gain.setValueAtTime(vol, ctx.currentTime);
        } catch (_err) {
          // Ignore if context already closed
        }
      },
      onStop: function () {
        oscList.forEach(function (osc) {
          try { osc.stop(); } catch (_err) {}
        });
        try { ctx.close(); } catch (_err) {}
      }
    };

    voices.set(id, voice);
    applyVoiceVolume(voice);
    syncGlobalStatusUI();
    ensureLoopRunning();
  }

  function getVoicesForPad(soundId) {
    var list = [];
    voices.forEach(function (v) {
      if (v.soundId === soundId) list.push(v);
    });
    return list;
  }

  function playQueueSound(sound, qKey, customFadeOutMs) {
    if (!sound) return;
    var targetKey = qKey || getViewQueueKey();
    state.queueActive = true;
    state.queueKey = targetKey;
    state.queueCurrentId = sound.id;

    if (typeof document !== "undefined" && document.hidden) {
      var activeVoice = null;
      voices.forEach(function (v) {
        if (!activeVoice && v.state !== "fading-out" && v.audio && !v.isTest) {
          activeVoice = v;
        }
      });
      if (activeVoice) {
        Array.from(voices.values()).forEach(function (v) {
          if (v !== activeVoice) {
            destroyVoice(v);
          }
        });
        activeVoice.isQueueVoice = true;
        activeVoice.queueKey = targetKey;
        transitionVoiceInPlace(activeVoice, sound);
        return;
      }
    }

    voices.forEach(function (v) {
      v.isSuperseded = true;
      v.loop = false;
      v.isQueueVoice = false;
      beginVoiceFadeOut(v, typeof customFadeOutMs === "number" ? customFadeOutMs : Math.min(state.fadeOutMs, 500));
      if (v.soundId && v.soundId !== sound.id) {
        syncPadVisuals(v.soundId);
      }
    });

    var pos = getQueueIndex(targetKey, sound.id);
    var label = state.queueLabels[targetKey] || "";
    state.lastCue = "Antrian " + label + " #" + (pos !== -1 ? pos + 1 : 1) + ": " + sound.name + (sound.loop ? " (Loop)" : "");
    startAudioVoice({
      soundId: sound.id,
      path: sound.path,
      label: sound.name,
      type: sound.type,
      loop: Boolean(sound.loop),
      isQueueVoice: true,
      queueKey: targetKey,
      isTest: false
    });
    syncQueuePanelUI();
  }

  function triggerPad(sound) {
    var existing = getVoicesForPad(sound.id);
    var activeNonFading = existing.filter(function (v) {
      return v.state !== "fading-out";
    });
    var viewKey = getViewQueueKey();
    var inQueueView = getViewMode(viewKey) === "queue";
    var isCurrentQueueVoice = state.queueActive && state.queueCurrentId === sound.id;

    if (activeNonFading.length > 0 && (sound.type === "sound" || sound.loop || isCurrentQueueVoice)) {
      activeNonFading.forEach(function (v) {
        v.loop = false;
        v.isQueueVoice = false;
        beginVoiceFadeOut(v);
      });
      if (isCurrentQueueVoice) {
        state.queueActive = false;
        state.queueKey = null;
        state.queueCurrentId = null;
        state.lastCue = "Antrian dihentikan: " + sound.name;
      } else {
        state.lastCue = "Fade keluar: " + sound.name;
      }
      syncPadVisuals(sound.id);
      syncGlobalStatusUI();
      syncQueuePanelUI();
      return;
    }

    if (state.queueModeEnabled && (inQueueView || (state.queueActive && state.queueKey === viewKey))) {
      playQueueSound(sound, viewKey);
      return;
    }

    state.queueActive = false;
    state.queueKey = null;
    state.queueCurrentId = null;

    // Single-active playback: fade out any active sound or test audio before playing the new one
    voices.forEach(function (v) {
      v.isSuperseded = true;
      v.loop = false;
      v.isQueueVoice = false;
      beginVoiceFadeOut(v, v.soundId === sound.id ? 95 : Math.min(state.fadeOutMs, 500));
      if (v.soundId && v.soundId !== sound.id) {
        syncPadVisuals(v.soundId);
      }
    });

    state.lastCue = sound.name;
    startAudioVoice({
      soundId: sound.id,
      path: sound.path,
      label: sound.name,
      type: sound.type,
      loop: Boolean(sound.loop),
      isTest: false
    });
    syncQueuePanelUI();
  }

  function togglePadLoop(sound) {
    sound.loop = !sound.loop;
    if (sound.path && String(sound.path).indexOf("blob:") !== 0) {
      state.padLoopOverrides[sound.path] = Boolean(sound.loop);
      saveUiState();
    }
    getVoicesForPad(sound.id).forEach(function (v) {
      if (v.state !== "fading-out") {
        v.loop = sound.loop;
        if (v.audio) {
          v.audio.loop = Boolean(typeof document !== "undefined" && document.hidden && sound.loop);
        }
        releasePreloadedDeck(v);
        if (sound.loop || v.isQueueVoice) {
          checkVoiceLoopHandover(v);
        }
      }
    });
    state.lastCue = (sound.loop ? "Loop aktif: " : "Loop mati: ") + sound.name;
    syncPadVisuals(sound.id);
    syncGlobalStatusUI();
    syncQueuePanelUI();
  }

  function fadeStopPad(soundId) {
    var list = getVoicesForPad(soundId);
    if (list.length === 0) return;
    list.forEach(function (v) {
      v.loop = false;
      v.isQueueVoice = false;
      beginVoiceFadeOut(v);
    });
    if (state.queueCurrentId === soundId) {
      state.queueActive = false;
      state.queueKey = null;
      state.queueCurrentId = null;
    }
    syncPadVisuals(soundId);
    syncGlobalStatusUI();
    syncQueuePanelUI();
  }

  function fadeStopAll() {
    state.queueActive = false;
    state.queueKey = null;
    state.queueCurrentId = null;
    if (voices.size === 0) {
      syncQueuePanelUI();
      return;
    }
    voices.forEach(function (v) {
      v.loop = false;
      v.isQueueVoice = false;
      beginVoiceFadeOut(v);
    });
    state.lastCue = "Mematikan semua sound (" + formatSeconds(state.fadeOutMs) + ")";
    padElements.forEach(function (_el, sid) {
      syncPadVisuals(sid);
    });
    syncGlobalStatusUI();
    syncQueuePanelUI();
  }

  function playTestAudio() {
    if (!state.testSoundPath) {
      state.lastCue = "Test Audio (Nada Bawaan)";
      playFallbackOscillatorChime();
      return;
    }
    state.lastCue = "Test Audio (" + extractDefaultName(state.testSoundPath) + ")";
    startAudioVoice({
      soundId: null,
      path: state.testSoundPath,
      label: "Audio Test",
      type: "system",
      isTest: true,
      onError: function () {
        playFallbackOscillatorChime();
      }
    });
  }

  function handleSpaceAction() {
    if (voices.size === 0) {
      playTestAudio();
      return;
    }

    var hasNonFading = false;
    voices.forEach(function (v) {
      if (v.state !== "fading-out") hasNonFading = true;
    });

    if (hasNonFading) {
      fadeStopAll();
    }
  }

  // =========================================
  // UI Syncing
  // =========================================
  function registerPadElement(soundId, el) {
    if (!soundId || !el) return;
    var list = padElements.get(soundId);
    if (!list) {
      padElements.set(soundId, [el]);
    } else if (list.indexOf(el) === -1) {
      list.push(el);
    }
  }

  function syncPadVisuals(soundId) {
    if (!soundId) return;
    var list = padElements.get(soundId);
    if (!list || list.length === 0) return;

    var sound = state.sounds.find(function (s) {
      return s.id === soundId;
    });
    var padVoices = getVoicesForPad(soundId);
    var anyActive = padVoices.some(function (v) {
      return v.state !== "fading-out";
    });
    var anyLooping = padVoices.some(function (v) {
      return v.state !== "fading-out" && v.loop;
    });
    var anyQueued = padVoices.some(function (v) {
      return v.state !== "fading-out" && v.isQueueVoice;
    });

    list.forEach(function (el) {
      var loopBtn = el.querySelector(".pad-loop-btn");
      if (sound && loopBtn) {
        loopBtn.classList.toggle("is-active", Boolean(sound.loop));
        loopBtn.setAttribute("aria-pressed", sound.loop ? "true" : "false");
        loopBtn.title = sound.loop ? "Loop aktif (klik untuk matikan)" : "Aktifkan ulang otomatis (Loop)";
      }

      var statusTextEl = el.querySelector(".pad-state-text");
      var isQueueRow = el.classList.contains("is-queue-item");

      if (padVoices.length === 0) {
        el.classList.remove("is-playing", "is-fading");
        el.style.setProperty("--progress", "0%");
        el.style.setProperty("--gain", "0");
        if (statusTextEl) statusTextEl.textContent = isQueueRow ? "ANTRE" : "SIAP";
        return;
      }

      if (anyActive) {
        el.classList.add("is-playing");
        el.classList.remove("is-fading");
        if (statusTextEl) {
          statusTextEl.textContent = anyLooping ? "LOOP" : (anyQueued ? "DIPUTAR" : "AKTIF");
        }
      } else {
        el.classList.remove("is-playing");
        el.classList.add("is-fading");
        if (statusTextEl) statusTextEl.textContent = "FADE";
      }
    });

    if (padVoices.length > 0) {
      syncPadProgress(soundId);
    }
  }

  function syncPadProgress(soundId) {
    var list = padElements.get(soundId);
    if (!list || list.length === 0) return;
    var padVoices = getVoicesForPad(soundId);
    if (padVoices.length === 0) return;

    var activeVoices = padVoices.filter(function (v) {
      return v.state !== "fading-out";
    });
    var latest = activeVoices.length > 0
      ? activeVoices[activeVoices.length - 1]
      : padVoices[padVoices.length - 1];
    var dur = latest.getDurationMs ? latest.getDurationMs() : 0;
    var elapsed = latest.getElapsedMs ? latest.getElapsedMs() : 0;
    var pct = dur > 0 ? clamp((elapsed / dur) * 100, 0, 100) : 100;

    var pctStr = pct.toFixed(1) + "%";
    var gainStr = latest.currentGain.toFixed(2);
    list.forEach(function (el) {
      el.style.setProperty("--progress", pctStr);
      el.style.setProperty("--gain", gainStr);
    });
  }

  function syncAllPadMetersReset() {
    padElements.forEach(function (list, sid) {
      if (getVoicesForPad(sid).length === 0) {
        (list || []).forEach(function (el) {
          el.classList.remove("is-playing", "is-fading");
          el.style.setProperty("--progress", "0%");
          el.style.setProperty("--gain", "0");
          var st = el.querySelector(".pad-state-text");
          if (st) st.textContent = el.classList.contains("is-queue-item") ? "ANTRE" : "SIAP";
        });
      }
    });
  }

  function syncGlobalStatusUI() {
    var totalCount = voices.size;
    var visibleActiveCount = 0;
    var anyTest = false;
    var anyNonFading = false;

    voices.forEach(function (v) {
      if (v.isTest && !v.isSuperseded) anyTest = true;
      if (v.state !== "fading-out") anyNonFading = true;
      if (!v.isLoopHandover && !v.isSuperseded) visibleActiveCount += 1;
    });

    var activeCount = anyNonFading && visibleActiveCount > 0 ? visibleActiveCount : totalCount;

    dom.oledActiveCount.textContent = activeCount + " AKTIF";
    dom.oledFadeInfo.textContent = "VOL " + Math.round(state.masterVolume * 100) + "% · IN " + formatSeconds(state.fadeInMs) + " · OUT " + formatSeconds(state.fadeOutMs);
    syncMediaSession();

    if (activeCount === 0) {
      dom.oledDisplay.setAttribute("data-state", "ready");
      dom.oledStatusLabel.textContent = "SIAP";
      dom.oledCueText.textContent = state.lastCue;

      dom.spaceMasterBtn.setAttribute("data-mode", "idle");
      dom.spaceBtnTitle.textContent = "Test Audio";
      dom.spaceBtnSub.textContent = "Ketuk atau tekan Spasi untuk cek speaker";
      return;
    }

    if (!anyNonFading) {
      dom.oledDisplay.setAttribute("data-state", "fading");
      dom.oledStatusLabel.textContent = "FADE KELUAR";
      dom.oledCueText.textContent = "Memudarkan " + activeCount + " audio (" + formatSeconds(state.fadeOutMs) + ")";

      dom.spaceMasterBtn.setAttribute("data-mode", "fading");
      dom.spaceBtnTitle.textContent = "Fade Keluar...";
      dom.spaceBtnSub.textContent = "Menghentikan " + activeCount + " audio secara perlahan";
      return;
    }

    if (anyTest && activeCount === 1) {
      dom.oledDisplay.setAttribute("data-state", "testing");
      dom.oledStatusLabel.textContent = "TESTING AUDIO";
      dom.oledCueText.textContent = state.lastCue;

      dom.spaceMasterBtn.setAttribute("data-mode", "testing");
      dom.spaceBtnTitle.textContent = "Matikan Test Audio (Fade)";
      dom.spaceBtnSub.textContent = "Tekan Spasi lagi untuk berhenti (" + formatSeconds(state.fadeOutMs) + ")";
      return;
    }

    dom.oledDisplay.setAttribute("data-state", "playing");
    dom.oledStatusLabel.textContent = "MEMUTAR";
    dom.oledCueText.textContent = state.lastCue;

    dom.spaceMasterBtn.setAttribute("data-mode", "playing");
    dom.spaceBtnTitle.textContent = "Matikan Semua (Fade)";
    dom.spaceBtnSub.textContent = activeCount + " audio aktif · Fade keluar " + formatSeconds(state.fadeOutMs);
  }

  function flashButtonPress(target) {
    if (!target) return;
    var els = Array.isArray(target) ? target : [target];
    els.forEach(function (el) {
      if (!el) return;
      el.classList.add("is-pressed");
      window.setTimeout(function () {
        el.classList.remove("is-pressed");
      }, 130);
    });
  }

  // =========================================
  // Filtering & Rendering
  // =========================================
  function compareCategoryNames(a, b) {
    var al = String(a || "").toLowerCase();
    var bl = String(b || "").toLowerCase();
    if (al === bl) return 0;
    if (al === "others") return 1;
    if (bl === "others") return -1;
    if (al === "games") return -1;
    if (bl === "games") return 1;
    return a.localeCompare(b, "id");
  }

  function getOrderedCategories() {
    var catCounts = new Map();
    state.sounds.forEach(function (s) {
      if (state.selectedType === "all" || s.type === state.selectedType) {
        catCounts.set(s.category, (catCounts.get(s.category) || 0) + 1);
      }
    });

    var soundOnlyCategories = new Set();
    var efekCategories = new Set();
    state.sounds.forEach(function (s) {
      var k = String(s.category || "").toLowerCase();
      if (!k) return;
      if (s.type === "efek") efekCategories.add(k);
      else soundOnlyCategories.add(k);
    });

    var existingLower = new Set();
    catCounts.forEach(function (_count, name) {
      existingLower.add(String(name).toLowerCase());
    });
    (state.configuredCategories || []).forEach(function (catName) {
      var key = String(catName || "").toLowerCase();
      if (!key || existingLower.has(key)) return;
      if (state.selectedType === "efek" && (key === "backsound" || (soundOnlyCategories.has(key) && !efekCategories.has(key)))) {
        return;
      }
      existingLower.add(key);
      catCounts.set(catName, 0);
    });

    var names = Array.from(catCounts.keys()).sort(compareCategoryNames);

    return { catCounts: catCounts, names: names };
  }

  function renderCategoryChips() {
    var data = getOrderedCategories();
    if (state.selectedCategory !== "all" && !data.catCounts.has(state.selectedCategory)) {
      state.selectedCategory = "all";
    }

    var totalInType = 0;
    data.catCounts.forEach(function (c) { totalInType += c; });

    dom.categoryRail.innerHTML = "";

    function makeChip(value, label, count) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cat-chip" + (state.selectedCategory === value ? " is-active" : "");
      btn.setAttribute("data-category", value);

      var textSpan = document.createElement("span");
      textSpan.textContent = label;

      var countSpan = document.createElement("span");
      countSpan.className = "cat-chip-count";
      countSpan.textContent = String(count);

      btn.appendChild(textSpan);
      btn.appendChild(countSpan);

      btn.addEventListener("click", function () {
        state.selectedCategory = value;
        saveUiState();
        renderCategoryChips();
        renderGrid();
      });

      return btn;
    }

    dom.categoryRail.appendChild(makeChip("all", "Semua", totalInType));
    data.names.forEach(function (catName) {
      dom.categoryRail.appendChild(makeChip(catName, catName, data.catCounts.get(catName)));
    });

    if (dom.categoryMobileSelect) {
      dom.categoryMobileSelect.innerHTML = "";
      var allOpt = document.createElement("option");
      allOpt.value = "all";
      allOpt.textContent = "Semua";
      dom.categoryMobileSelect.appendChild(allOpt);

      var mobileCountsMap = new Map();
      mobileCountsMap.set("all", totalInType);

      data.names.forEach(function (catName) {
        var opt = document.createElement("option");
        opt.value = catName;
        opt.textContent = catName;
        dom.categoryMobileSelect.appendChild(opt);
        mobileCountsMap.set(String(catName).toLowerCase(), data.catCounts.get(catName));
      });

      dom.categoryMobileSelect.value = state.selectedCategory;
      if (dom.categoryMobileCount) {
        var activeCount = state.selectedCategory === "all"
          ? totalInType
          : (data.catCounts.get(state.selectedCategory) || 0);
        dom.categoryMobileCount.textContent = String(activeCount);
      }
      renderHardwareSelect(
        dom.categoryMobileSelect,
        dom.categoryMobileValue,
        dom.categoryMobileMenu,
        dom.categoryMobileField,
        dom.categoryMobileTrigger,
        mobileCountsMap,
        function (nextVal) {
          state.selectedCategory = nextVal;
          saveUiState();
          renderCategoryChips();
          renderGrid();
        }
      );
    }

    if (dom.deleteCategoryBtn) {
      var canDeleteCategory = state.selectedCategory !== "all";
      dom.deleteCategoryBtn.hidden = !canDeleteCategory;
      if (canDeleteCategory && dom.deleteCategoryLabel) {
        dom.deleteCategoryLabel.textContent = "Hapus " + state.selectedCategory;
        dom.deleteCategoryBtn.title = "Hapus kategori \"" + state.selectedCategory + "\"";
      }
    }
    syncUrlImportBarUI();
  }

  function updateTypeCounts() {
    var total = state.sounds.length;
    var efekCount = 0;
    var soundCount = 0;
    state.sounds.forEach(function (s) {
      if (s.type === "efek") efekCount += 1;
      else soundCount += 1;
    });
    dom.countAll.textContent = String(total);
    dom.countEfek.textContent = String(efekCount);
    dom.countSound.textContent = String(soundCount);
  }

  function getFilteredSounds() {
    var q = state.searchQuery.trim().toLowerCase();
    return state.sounds.filter(function (s) {
      if (state.selectedType !== "all" && s.type !== state.selectedType) return false;
      if (state.selectedCategory !== "all" && s.category !== state.selectedCategory) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().indexOf(q) !== -1 ||
        s.category.toLowerCase().indexOf(q) !== -1 ||
        s.type.toLowerCase().indexOf(q) !== -1 ||
        (s.key && s.key.toLowerCase() === q)
      );
    });
  }

  function createPadDeleteButton(sound) {
    var delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "pad-delete-btn";
    delBtn.setAttribute("aria-label", "Hapus " + sound.name);
    delBtn.title = "Hapus sound ini";
    delBtn.innerHTML =
      '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<polyline points="3 6 5 6 21 6"></polyline>' +
      '<path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>' +
      '<path d="M10 11v6"></path>' +
      '<path d="M14 11v6"></path>' +
      '<path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>' +
      '</svg>';
    delBtn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      openDeleteConfirmModal({ kind: "sound", sound: sound });
    });
    delBtn.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") {
        ev.stopPropagation();
      }
    });
    return delBtn;
  }

  function createPadElement(sound) {
    var card = document.createElement("div");
    card.className = "sound-pad";
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.setAttribute("data-id", sound.id);
    card.setAttribute("data-type", sound.type);
    card.setAttribute(
      "aria-label",
      sound.name + " (" + (sound.type === "efek" ? "Efek" : "Sound") + ", " + sound.category + (sound.key ? ", tombol " + sound.key : "") + ")"
    );

    // Top row: LED + status + keycap + stop btn
    var top = document.createElement("div");
    top.className = "pad-top";

    var ledGroup = document.createElement("span");
    ledGroup.className = "pad-led-group";

    var led = document.createElement("span");
    led.className = "pad-led";
    led.setAttribute("aria-hidden", "true");

    var stateText = document.createElement("span");
    stateText.className = "pad-state-text";
    stateText.textContent = "SIAP";

    ledGroup.appendChild(led);
    ledGroup.appendChild(stateText);

    var topRight = document.createElement("span");
    topRight.className = "pad-top-right";

    var stopBtn = document.createElement("button");
    stopBtn.type = "button";
    stopBtn.className = "pad-stop-btn";
    stopBtn.setAttribute("aria-label", "Matikan " + sound.name);
    stopBtn.title = "Fade keluar sound ini";
    stopBtn.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1.5"></rect></svg>';
    stopBtn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      fadeStopPad(sound.id);
    });
    topRight.appendChild(stopBtn);
    topRight.appendChild(createPadDeleteButton(sound));

    if (sound.key) {
      var keycap = document.createElement("kbd");
      keycap.className = "pad-keycap";
      keycap.textContent = sound.key;
      topRight.appendChild(keycap);
    }

    top.appendChild(ledGroup);
    top.appendChild(topRight);

    // Middle body: default sound name
    var body = document.createElement("div");
    body.className = "pad-body";

    var title = document.createElement("h2");
    title.className = "pad-title";
    title.textContent = sound.name;
    title.title = sound.name;
    body.appendChild(title);

    // Bottom badges: Jenis + Kategori + Loop Toggle
    var footer = document.createElement("div");
    footer.className = "pad-footer";

    var meta = document.createElement("div");
    meta.className = "pad-meta";

    var typeBadge = document.createElement("span");
    typeBadge.className = "badge-type";
    typeBadge.setAttribute("data-type", sound.type);
    typeBadge.textContent = sound.type === "efek" ? "Efek" : "Sound";

    if (sound.category) {
      var catBadge = document.createElement("span");
      catBadge.className = "badge-category";
      catBadge.textContent = sound.category;
      meta.appendChild(typeBadge);
      meta.appendChild(catBadge);
    }

    var loopBtn = document.createElement("button");
    loopBtn.type = "button";
    loopBtn.className = "pad-loop-btn" + (sound.loop ? " is-active" : "");
    loopBtn.setAttribute("aria-pressed", sound.loop ? "true" : "false");
    loopBtn.setAttribute("aria-label", "Loop " + sound.name);
    loopBtn.title = sound.loop ? "Loop aktif (klik untuk matikan)" : "Aktifkan ulang otomatis (Loop)";
    loopBtn.innerHTML =
      '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<polyline points="17 1 21 5 17 9"></polyline>' +
      '<path d="M3 11V9a4 4 0 0 1 4-4h14"></path>' +
      '<polyline points="7 23 3 19 7 15"></polyline>' +
      '<path d="M21 13v2a4 4 0 0 1-4 4H3"></path>' +
      '</svg>' +
      '<span class="pad-loop-label">Loop</span>';
    loopBtn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      togglePadLoop(sound);
    });
    loopBtn.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") {
        ev.stopPropagation();
      }
    });

    footer.appendChild(meta);
    footer.appendChild(loopBtn);

    // Bottom envelope meter
    var meterTrack = document.createElement("div");
    meterTrack.className = "pad-meter-track";
    meterTrack.setAttribute("aria-hidden", "true");

    var meterFill = document.createElement("div");
    meterFill.className = "pad-meter-fill";
    meterTrack.appendChild(meterFill);

    card.appendChild(top);
    card.appendChild(body);
    card.appendChild(footer);
    card.appendChild(meterTrack);

    card.addEventListener("click", function () {
      triggerPad(sound);
    });

    card.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") {
        ev.preventDefault();
        triggerPad(sound);
        flashButtonPress(card);
      }
    });

    return card;
  }

  function createQueueRowElement(sound, queueIndex, qKey, queueLength) {
    var row = document.createElement("div");
    row.className = "sound-pad is-queue-item";
    row.setAttribute("role", "button");
    row.setAttribute("tabindex", "0");
    row.setAttribute("data-id", sound.id);
    row.setAttribute("data-type", sound.type);
    row.setAttribute(
      "aria-label",
      "Antrian " + (queueIndex + 1) + ": " + sound.name + (sound.key ? ", tombol " + sound.key : "")
    );

    var posBadge = document.createElement("div");
    posBadge.className = "queue-pos";
    posBadge.textContent = String(queueIndex + 1).padStart(2, "0");

    var main = document.createElement("div");
    main.className = "queue-row-main";

    var statusLine = document.createElement("div");
    statusLine.className = "queue-status-line";

    var led = document.createElement("span");
    led.className = "pad-led";
    led.setAttribute("aria-hidden", "true");

    var stateText = document.createElement("span");
    stateText.className = "pad-state-text";
    stateText.textContent = "ANTRE";

    statusLine.appendChild(led);
    statusLine.appendChild(stateText);

    var title = document.createElement("h2");
    title.className = "pad-title";
    title.textContent = sound.name;
    title.title = sound.name;

    var meta = document.createElement("div");
    meta.className = "pad-meta";

    var typeBadge = document.createElement("span");
    typeBadge.className = "badge-type";
    typeBadge.setAttribute("data-type", sound.type);
    typeBadge.textContent = sound.type === "efek" ? "Efek" : "Sound";

    var catBadge = document.createElement("span");
    catBadge.className = "badge-category";
    catBadge.textContent = sound.category;

    meta.appendChild(typeBadge);
    meta.appendChild(catBadge);

    main.appendChild(statusLine);
    main.appendChild(title);
    main.appendChild(meta);

    var actions = document.createElement("div");
    actions.className = "queue-row-actions";

    var loopBtn = document.createElement("button");
    loopBtn.type = "button";
    loopBtn.className = "pad-loop-btn" + (sound.loop ? " is-active" : "");
    loopBtn.setAttribute("aria-pressed", sound.loop ? "true" : "false");
    loopBtn.setAttribute("aria-label", "Loop " + sound.name);
    loopBtn.title = sound.loop ? "Loop aktif (klik untuk matikan)" : "Aktifkan ulang otomatis (Loop)";
    loopBtn.innerHTML =
      '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<polyline points="17 1 21 5 17 9"></polyline>' +
      '<path d="M3 11V9a4 4 0 0 1 4-4h14"></path>' +
      '<polyline points="7 23 3 19 7 15"></polyline>' +
      '<path d="M21 13v2a4 4 0 0 1-4 4H3"></path>' +
      '</svg>' +
      '<span class="pad-loop-label">Loop</span>';
    loopBtn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      togglePadLoop(sound);
    });
    loopBtn.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") {
        ev.stopPropagation();
      }
    });

    var upBtn = document.createElement("button");
    upBtn.type = "button";
    upBtn.className = "queue-order-btn";
    upBtn.setAttribute("aria-label", "Naikkan urutan " + sound.name);
    upBtn.title = "Geser ke atas";
    upBtn.disabled = queueIndex <= 0;
    upBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="18 15 12 9 6 15"></polyline></svg>';
    upBtn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      moveQueueItem(qKey, sound.id, -1);
    });

    var downBtn = document.createElement("button");
    downBtn.type = "button";
    downBtn.className = "queue-order-btn";
    downBtn.setAttribute("aria-label", "Turunkan urutan " + sound.name);
    downBtn.title = "Geser ke bawah";
    downBtn.disabled = queueIndex >= queueLength - 1;
    downBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>';
    downBtn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      moveQueueItem(qKey, sound.id, 1);
    });

    var stopBtn = document.createElement("button");
    stopBtn.type = "button";
    stopBtn.className = "pad-stop-btn";
    stopBtn.setAttribute("aria-label", "Matikan " + sound.name);
    stopBtn.title = "Fade keluar sound ini";
    stopBtn.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1.5"></rect></svg>';
    stopBtn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      fadeStopPad(sound.id);
    });

    actions.appendChild(loopBtn);
    actions.appendChild(upBtn);
    actions.appendChild(downBtn);
    actions.appendChild(stopBtn);
    actions.appendChild(createPadDeleteButton(sound));

    if (sound.key) {
      var keycap = document.createElement("kbd");
      keycap.className = "pad-keycap";
      keycap.textContent = sound.key;
      actions.appendChild(keycap);
    }

    var meterTrack = document.createElement("div");
    meterTrack.className = "pad-meter-track";
    meterTrack.setAttribute("aria-hidden", "true");

    var meterFill = document.createElement("div");
    meterFill.className = "pad-meter-fill";
    meterTrack.appendChild(meterFill);

    row.appendChild(posBadge);
    row.appendChild(main);
    row.appendChild(actions);
    row.appendChild(meterTrack);

    row.addEventListener("click", function () {
      triggerPad(sound);
    });

    row.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") {
        ev.preventDefault();
        triggerPad(sound);
        flashButtonPress(row);
      }
    });

    return row;
  }

  function syncQueueModeToggleUI() {
    if (!dom.queueModeBtn) return;
    var active = Boolean(state.queueModeEnabled);
    dom.queueModeBtn.classList.toggle("is-active", active);
    dom.queueModeBtn.setAttribute("aria-checked", active ? "true" : "false");
    dom.queueModeBtn.title = active
      ? "Mode Antrian aktif (klik untuk mematikan & sembunyikan bar antrian)"
      : "Aktifkan Mode Antrian untuk memutar urutan lagu otomatis & menampilkan bar antrian";
  }

  function setQueueModeEnabled(enabled) {
    var next = Boolean(enabled);
    if (state.queueModeEnabled === next) return;
    state.queueModeEnabled = next;
    saveUiState();

    if (!next) {
      state.queueActive = false;
      state.queueKey = null;
      state.queueCurrentId = null;
      voices.forEach(function (v) {
        if (v.isQueueVoice) {
          v.isQueueVoice = false;
          v.queueKey = null;
          if (!v.loop) {
            v.preloadedAudio = null;
            v.preloadedForSoundId = null;
          }
          syncPadVisuals(v.soundId);
        }
      });
    }

    syncQueueModeToggleUI();
    renderGrid();
    syncGlobalStatusUI();
    syncQueuePanelUI();
  }

  function syncQueuePanelUI() {
    if (!dom.queuePanel) return;
    if (state.sounds.length === 0 || (!state.queueModeEnabled && !state.queueActive)) {
      dom.queuePanel.hidden = true;
      return;
    }

    var viewKey = getViewQueueKey();
    var viewIds = getQueueIds(viewKey);
    var total = viewIds.length;
    var viewLabel = state.queueLabels[viewKey] || state.selectedCategory || "Sound";
    var inQueueMode = getViewMode(viewKey) === "queue";
    var isViewingActiveQueue = state.queueActive && state.queueKey === viewKey;
    var hasOtherActiveQueue = state.queueActive && state.queueKey && state.queueKey !== viewKey;

    if (total === 0 && !state.queueActive) {
      dom.queuePanel.hidden = true;
      return;
    }

    dom.queuePanel.hidden = false;
    dom.queuePanel.classList.toggle("is-compact", Boolean(hasOtherActiveQueue));

    if (dom.queueTitle) {
      dom.queueTitle.textContent = "Antrian " + viewLabel;
    }

    if (dom.queueOpenBtn && dom.queueOpenLabel) {
      if (hasOtherActiveQueue) {
        var activeLabel = state.queueLabels[state.queueKey] || "Antrian";
        dom.queueOpenBtn.hidden = false;
        dom.queueOpenLabel.textContent = "Buka " + activeLabel;
      } else {
        dom.queueOpenBtn.hidden = true;
      }
    }

    if (dom.queueViewLabel) {
      dom.queueViewLabel.textContent = inQueueMode ? "Mode Grid" : "Mode Daftar";
    }
    if (dom.queueViewBtn) {
      dom.queueViewBtn.classList.toggle("is-active", inQueueMode);
      dom.queueViewBtn.setAttribute("aria-pressed", inQueueMode ? "true" : "false");
    }

    if (isViewingActiveQueue && state.queueCurrentId) {
      var currentIdx = getQueueIndex(viewKey, state.queueCurrentId);
      var currentSound = getSoundById(state.queueCurrentId);
      var nextSound = getNextQueueSound(viewKey, state.queueCurrentId);
      if (currentSound) {
        var info = "Memutar #" + (currentIdx + 1) + " dari " + total + " · " + currentSound.name;
        if (currentSound.loop) {
          info += " · Loop sound aktif (tahan di lagu ini)";
        } else if (nextSound && nextSound.id !== currentSound.id) {
          info += " → Berikutnya: " + nextSound.name;
        } else if (!nextSound) {
          info += total === 1 ? " · Berhenti setelah selesai" : " · Lagu terakhir";
        }
        dom.queueSubtitle.textContent = info;
      }
    } else if (hasOtherActiveQueue) {
      var bgSound = state.queueCurrentId ? getSoundById(state.queueCurrentId) : null;
      var bgCat = state.queueLabels[state.queueKey] || "";
      dom.queueSubtitle.textContent = "Antrian " + bgCat + " sedang jalan" + (bgSound ? " (" + bgSound.name + ")" : "") + " · " + total + " sound di kategori ini";
    } else {
      dom.queueSubtitle.textContent = total === 1
        ? "1 sound di " + viewLabel + " · berhenti otomatis setelah selesai (aktifkan Loop di sound jika ingin mengulang)"
        : total + " sound di " + viewLabel + " · otomatis nyambung fade ke urutan berikutnya";
    }

    dom.queuePlayBtn.classList.toggle("is-playing", isViewingActiveQueue);
    dom.queuePlayBtn.disabled = total === 0 && !isViewingActiveQueue;
    dom.queuePlayLabel.textContent = isViewingActiveQueue ? "Hentikan Antrian" : "Mulai Antrian";

    var disableSteps = total <= 1;
    dom.queuePrevBtn.disabled = disableSteps;
    dom.queueNextBtn.disabled = disableSteps;

    dom.queueLoopBtn.disabled = disableSteps;
    dom.queueLoopBtn.classList.toggle("is-active", state.queueLoop && !disableSteps);
    dom.queueLoopBtn.setAttribute("aria-pressed", state.queueLoop && !disableSteps ? "true" : "false");
    dom.queueLoopBtn.title = disableSteps
      ? "Ulang Antrian hanya berlaku untuk lebih dari 1 sound; gunakan tombol Loop pada sound untuk mengulang 1 lagu"
      : "Ulangi antrian ke urutan pertama setelah lagu terakhir selesai";
  }

  function setMixerOpen(open) {
    var isOpen = Boolean(open);
    state.mixerOpen = isOpen;
    if (dom.mixerPanel) {
      dom.mixerPanel.hidden = !isOpen;
      dom.mixerPanel.classList.toggle("is-open", isOpen);
    }
    if (dom.controlsToggle) {
      dom.controlsToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
    }
    if (isOpen && dom.settingsModalClose && typeof dom.settingsModalClose.focus === "function") {
      dom.settingsModalClose.focus();
    }
  }

  function setUrlBarVisible(visible, skipSave) {
    var show = Boolean(visible);
    state.showUrlBar = show;
    if (dom.appShell) {
      dom.appShell.classList.toggle("is-url-bar-hidden", !show);
    }
    if (dom.urlBarVisibilityBtn) {
      dom.urlBarVisibilityBtn.classList.toggle("is-active", show);
      dom.urlBarVisibilityBtn.setAttribute("aria-checked", show ? "true" : "false");
    }
    if (!skipSave) {
      saveUiState();
    }
  }

  function setProMode(enabled, skipSave) {
    var active = Boolean(enabled);
    state.proMode = active;
    if (dom.appShell) {
      dom.appShell.classList.toggle("is-pro-mode", active);
    }
    if (typeof document !== "undefined" && document.body && document.body.classList) {
      document.body.classList.toggle("is-pro-mode", active);
    }
    if (dom.proModeBtn) {
      dom.proModeBtn.classList.toggle("is-active", active);
      dom.proModeBtn.setAttribute("aria-checked", active ? "true" : "false");
    }
    if (dom.proDockControls) {
      dom.proDockControls.hidden = !active;
    }
    if (!skipSave) {
      saveUiState();
    }
  }

  function isWakeLockSupported() {
    return Boolean(typeof navigator !== "undefined" && navigator.wakeLock && typeof navigator.wakeLock.request === "function");
  }

  function syncWakeLockUI() {
    var enabled = Boolean(state.keepScreenAwake);
    if (dom.wakeLockBtn) {
      dom.wakeLockBtn.classList.toggle("is-active", enabled);
      dom.wakeLockBtn.setAttribute("aria-checked", enabled ? "true" : "false");
    }

    var isActive = Boolean(wakeLockSentinel && !wakeLockSentinel.released);
    if (dom.awakePill) {
      dom.awakePill.hidden = !isActive;
    }

    if (dom.wakeLockStatusDesc) {
      if (!enabled) {
        dom.wakeLockStatusDesc.textContent = "Mati — layar mengikuti pengaturan hemat daya perangkat";
      } else if (!isWakeLockSupported()) {
        dom.wakeLockStatusDesc.textContent = "Tidak didukung di koneksi ini (browser mewajibkan HTTPS atau localhost)";
      } else if (isActive) {
        dom.wakeLockStatusDesc.textContent = "Aktif — layar dijaga tetap menyala selama halaman terbuka";
      } else {
        dom.wakeLockStatusDesc.textContent = "Siap — akan mengunci layar tetap menyala saat halaman aktif";
      }
    }
  }

  function requestWakeLock() {
    if (!state.keepScreenAwake || !isWakeLockSupported()) {
      syncWakeLockUI();
      return Promise.resolve(false);
    }
    if (typeof document !== "undefined" && document.visibilityState !== "visible") {
      syncWakeLockUI();
      return Promise.resolve(false);
    }
    if (wakeLockSentinel && !wakeLockSentinel.released) {
      syncWakeLockUI();
      return Promise.resolve(true);
    }

    return navigator.wakeLock.request("screen").then(function (sentinel) {
      if (!state.keepScreenAwake) {
        try { sentinel.release(); } catch (_err) {}
        wakeLockSentinel = null;
        syncWakeLockUI();
        return false;
      }
      wakeLockSentinel = sentinel;
      if (sentinel && typeof sentinel.addEventListener === "function") {
        sentinel.addEventListener("release", function () {
          if (wakeLockSentinel === sentinel) {
            wakeLockSentinel = null;
          }
          syncWakeLockUI();
        });
      }
      syncWakeLockUI();
      return true;
    }).catch(function () {
      wakeLockSentinel = null;
      syncWakeLockUI();
      return false;
    });
  }

  function releaseWakeLock() {
    var sentinel = wakeLockSentinel;
    wakeLockSentinel = null;
    if (sentinel && !sentinel.released && typeof sentinel.release === "function") {
      try {
        sentinel.release().catch(function () {});
      } catch (_err) {}
    }
    syncWakeLockUI();
  }

  function setKeepScreenAwake(enabled, skipSave) {
    var active = Boolean(enabled);
    state.keepScreenAwake = active;
    if (active) {
      requestWakeLock();
    } else {
      releaseWakeLock();
    }
    syncWakeLockUI();
    if (!skipSave) {
      saveUiState();
    }
  }

  function getSilentKeepAliveUrl() {
    if (silentKeepAliveUrl) return silentKeepAliveUrl;
    var sampleRate = 8000;
    var numSamples = sampleRate; // 1 second of 16-bit mono PCM silence
    var dataSize = numSamples * 2;
    var buffer = new ArrayBuffer(44 + dataSize);
    var view = new DataView(buffer);

    function writeAscii(offset, str) {
      for (var i = 0; i < str.length; i += 1) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    }

    writeAscii(0, "RIFF");
    view.setUint32(4, 36 + dataSize, true);
    writeAscii(8, "WAVE");
    writeAscii(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeAscii(36, "data");
    view.setUint32(40, dataSize, true);

    var blob = new Blob([buffer], { type: "audio/wav" });
    silentKeepAliveUrl = URL.createObjectURL(blob);
    return silentKeepAliveUrl;
  }

  function startBackgroundKeepAlive() {
    if (!state.backgroundMode || voices.size > 0 || isIOSDevice) return;
    if (!keepAliveAudio) {
      keepAliveAudio = new Audio(getSilentKeepAliveUrl());
      keepAliveAudio.loop = true;
      keepAliveAudio.preload = "auto";
      keepAliveAudio.volume = 0.01;
    }
    if (!keepAliveAudio.paused) {
      keepAlivePlaying = true;
      return;
    }
    try {
      var p = keepAliveAudio.play();
      if (p && typeof p.then === "function") {
        p.then(function () {
          keepAlivePlaying = true;
          syncMediaSession();
        }).catch(function () {
          // Ignore autoplay restriction before user interaction
        });
      } else {
        keepAlivePlaying = true;
      }
    } catch (_err) {
      // Ignore autoplay errors
    }
  }

  function stopBackgroundKeepAlive() {
    keepAlivePlaying = false;
    if (keepAliveAudio) {
      try {
        keepAliveAudio.pause();
      } catch (_err) {}
    }
  }

  function syncBackgroundModeUI() {
    var enabled = Boolean(state.backgroundMode);
    if (dom.bgModeBtn) {
      dom.bgModeBtn.classList.toggle("is-active", enabled);
      dom.bgModeBtn.setAttribute("aria-checked", enabled ? "true" : "false");
    }
    if (dom.bgModeStatusDesc) {
      dom.bgModeStatusDesc.textContent = enabled
        ? "Aktif — audio, fade & antrian tetap berjalan saat diminimalkan / layar terkunci, serta cegah tutup tab tidak sengaja"
        : "Mati — audio & antrian mengikuti siklus standar tab browser";
    }
  }

  function setBackgroundMode(enabled, skipSave) {
    var active = Boolean(enabled);
    state.backgroundMode = active;
    if (active) {
      if (hasUserGesture) {
        startBackgroundKeepAlive();
      }
    } else {
      stopBackgroundKeepAlive();
    }
    syncBackgroundModeUI();
    syncMediaSession();
    if (!skipSave) {
      saveUiState();
    }
  }

  function initMediaSession() {
    if (typeof navigator === "undefined" || !navigator.mediaSession) return;
    var ms = navigator.mediaSession;
    if (typeof ms.setActionHandler !== "function") return;

    try {
      ms.setActionHandler("stop", function () { fadeStopAll(); });
    } catch (_err) {}
    try {
      ms.setActionHandler("pause", function () { fadeStopAll(); });
    } catch (_err) {}
    try {
      ms.setActionHandler("play", function () {
        if (voices.size === 0 && state.queueModeEnabled) {
          var viewKey = getViewQueueKey();
          var ids = getQueueIds(viewKey);
          if (ids.length > 0) {
            var first = getSoundById(ids[0]);
            if (first) playQueueSound(first, viewKey);
          }
        } else if (state.backgroundMode) {
          startBackgroundKeepAlive();
        }
      });
    } catch (_err) {}
    try {
      ms.setActionHandler("nexttrack", function () {
        if (state.queueActive && state.queueKey) {
          var next = getNextQueueSound(state.queueKey, state.queueCurrentId);
          if (next) playQueueSound(next, state.queueKey);
        }
      });
    } catch (_err) {}
    try {
      ms.setActionHandler("previoustrack", function () {
        if (state.queueActive && state.queueKey) {
          var prev = getPrevQueueSound(state.queueKey, state.queueCurrentId);
          if (prev) playQueueSound(prev, state.queueKey);
        }
      });
    } catch (_err) {}
  }

  function syncMediaSession() {
    if (typeof navigator === "undefined" || !navigator.mediaSession) return;
    var ms = navigator.mediaSession;
    var primary = null;
    voices.forEach(function (v) {
      if (v.state !== "fading-out" && !v.isSuperseded) {
        primary = v;
      }
    });

    if (primary) {
      var snd = primary.soundId ? getSoundById(primary.soundId) : null;
      var album = snd && snd.category ? snd.category : (primary.type === "efek" ? "Efek" : "Soundboard");
      if (typeof window.MediaMetadata === "function") {
        try {
          ms.metadata = new window.MediaMetadata({
            title: primary.label || "Soundboard Audio",
            artist: "Soundboard Operator",
            album: album
          });
        } catch (_err) {}
      }
      try {
        ms.playbackState = "playing";
      } catch (_err) {}
      return;
    }

    if (state.backgroundMode && keepAlivePlaying) {
      if (typeof window.MediaMetadata === "function") {
        try {
          ms.metadata = new window.MediaMetadata({
            title: "Standby — Siap Diputar",
            artist: "Soundboard Operator",
            album: "Mode Latar Belakang"
          });
        } catch (_err) {}
      }
      try {
        ms.playbackState = "paused";
      } catch (_err) {}
      return;
    }

    try {
      ms.playbackState = "none";
    } catch (_err) {}
  }

  function resetMixerToDefaults() {
    state.masterVolume = clamp(Number(defaults.masterVolume ?? 0.85), 0, 1);
    state.fadeInMs = clamp(Number(defaults.fadeInMs ?? 300), 0, 2000);
    state.fadeOutMs = clamp(Number(defaults.fadeOutMs ?? 800), 100, 3000);

    var volPct = Math.round(state.masterVolume * 100);
    if (dom.masterVolumeSlider) dom.masterVolumeSlider.value = String(volPct);
    if (dom.masterVolumeVal) dom.masterVolumeVal.textContent = volPct + "%";
    if (dom.fadeInSlider) dom.fadeInSlider.value = String(state.fadeInMs);
    if (dom.fadeInVal) dom.fadeInVal.textContent = formatSeconds(state.fadeInMs);
    if (dom.fadeOutSlider) dom.fadeOutSlider.value = String(state.fadeOutMs);
    if (dom.fadeOutVal) dom.fadeOutVal.textContent = formatSeconds(state.fadeOutMs);

    voices.forEach(applyVoiceVolume);
    syncGlobalStatusUI();
    saveUiState();
    showToast("info", "Volume & Fade dikembalikan ke default.");
  }

  function getSplitPaneCount(layout) {
    if (layout === "split-2") return 2;
    if (layout === "split-2x2" || layout === "split-4") return 4;
    return 0;
  }

  function getSplitSelectableCategories() {
    var items = [];
    var validValues = new Set();
    var efekCount = 0;
    var soundCount = 0;
    var catCounts = new Map();

    state.sounds.forEach(function (s) {
      if (s.type === "efek") efekCount += 1;
      else soundCount += 1;
      var cat = formatCategoryLabel(s.category || "Umum");
      catCounts.set(cat, (catCounts.get(cat) || 0) + 1);
    });

    (state.configuredCategories || []).forEach(function (cat) {
      var clean = formatCategoryLabel(cat);
      if (clean && !catCounts.has(clean)) {
        catCounts.set(clean, 0);
      }
    });

    items.push({ value: "all", label: "Semua Sound & Efek", count: state.sounds.length });
    items.push({ value: "__type__:efek", label: "Semua Efek", count: efekCount });
    items.push({ value: "__type__:sound", label: "Semua Sound", count: soundCount });

    Array.from(catCounts.keys()).sort(compareCategoryNames).forEach(function (catName) {
      items.push({ value: catName, label: catName, count: catCounts.get(catName) || 0 });
    });

    items.forEach(function (it) {
      validValues.add(it.value);
    });

    return { items: items, validValues: validValues };
  }

  function ensureSplitPaneDefaults() {
    var count = getSplitPaneCount(state.desktopLayout);
    if (count === 0) return;

    var data = getSplitSelectableCategories();
    if (!Array.isArray(state.splitPaneCategories)) {
      state.splitPaneCategories = ["", "", "", ""];
    }
    while (state.splitPaneCategories.length < 4) {
      state.splitPaneCategories.push("");
    }

    var preferredPool = data.items
      .filter(function (it) { return it.count > 0 && it.value !== "all" && it.value.indexOf("__type__:") !== 0; })
      .map(function (it) { return it.value; });
    ["__type__:efek", "__type__:sound", "all"].forEach(function (fb) {
      if (data.validValues.has(fb)) preferredPool.push(fb);
    });

    var used = new Set();
    for (var i = 0; i < count; i += 1) {
      var cur = state.splitPaneCategories[i];
      if (cur && data.validValues.has(cur)) {
        used.add(cur);
      } else {
        state.splitPaneCategories[i] = "";
      }
    }

    for (var j = 0; j < count; j += 1) {
      if (state.splitPaneCategories[j]) continue;
      var pick = preferredPool.find(function (cand) { return !used.has(cand); }) || preferredPool[0] || "all";
      state.splitPaneCategories[j] = pick;
      used.add(pick);
    }
  }

  function getSoundsForSplitPane(paneValue) {
    var q = state.searchQuery.trim().toLowerCase();
    return state.sounds.filter(function (s) {
      if (paneValue === "__type__:efek" && s.type !== "efek") return false;
      else if (paneValue === "__type__:sound" && s.type !== "sound") return false;
      else if (paneValue && paneValue !== "all" && paneValue.indexOf("__type__:") !== 0 && s.category !== paneValue) return false;

      if (!q) return true;
      return (
        s.name.toLowerCase().indexOf(q) !== -1 ||
        s.category.toLowerCase().indexOf(q) !== -1 ||
        s.type.toLowerCase().indexOf(q) !== -1 ||
        (s.key && s.key.toLowerCase() === q)
      );
    });
  }

  function setDesktopLayout(nextLayout, skipSave) {
    var valid = nextLayout === "split-2" || nextLayout === "split-2x2" || nextLayout === "split-4"
      ? nextLayout
      : "single";
    state.desktopLayout = valid;
    var isSplit = valid !== "single";

    if (dom.appShell) {
      dom.appShell.classList.toggle("is-split-layout", isSplit);
      dom.appShell.setAttribute("data-desktop-layout", valid);
    }
    if (typeof document !== "undefined" && document.body && document.body.classList) {
      document.body.classList.toggle("is-split-layout", isSplit);
    }

    (dom.layoutButtons || []).forEach(function (btn) {
      var active = btn.getAttribute("data-layout") === valid;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });

    if (dom.splitAddCategoryBtn) {
      dom.splitAddCategoryBtn.hidden = !isSplit;
    }

    if (isSplit) {
      ensureSplitPaneDefaults();
    }

    renderSettingsSplitConfig();
    if (!skipSave) {
      saveUiState();
    }
    renderGrid();
  }

  function renderSettingsSplitConfig() {
    if (!dom.settingsSplitConfig) return;
    var count = getSplitPaneCount(state.desktopLayout);
    if (count === 0) {
      dom.settingsSplitConfig.hidden = true;
      dom.settingsSplitConfig.innerHTML = "";
      return;
    }

    ensureSplitPaneDefaults();
    var data = getSplitSelectableCategories();
    dom.settingsSplitConfig.hidden = false;
    dom.settingsSplitConfig.innerHTML = "";

    for (var i = 0; i < count; i += 1) {
      (function (paneIdx) {
        var row = document.createElement("div");
        row.className = "settings-split-row";

        var label = document.createElement("label");
        label.className = "settings-split-label";
        label.setAttribute("for", "settings-pane-select-" + paneIdx);
        label.textContent = "PANEL " + (paneIdx + 1);

        var sel = document.createElement("select");
        sel.id = "settings-pane-select-" + paneIdx;
        sel.className = "settings-split-select";

        data.items.forEach(function (it) {
          var opt = document.createElement("option");
          opt.value = it.value;
          opt.textContent = it.label + " (" + it.count + ")";
          sel.appendChild(opt);
        });

        sel.value = state.splitPaneCategories[paneIdx] || "all";
        sel.addEventListener("change", function () {
          state.splitPaneCategories[paneIdx] = sel.value || "all";
          saveUiState();
          renderGrid();
        });

        row.appendChild(label);
        row.appendChild(sel);
        dom.settingsSplitConfig.appendChild(row);
      })(i);
    }
  }

  function renderSplitDesk() {
    if (!dom.splitDesk) return;
    dynamicHardwareSelects = [];
    var count = getSplitPaneCount(state.desktopLayout);

    if (count === 0) {
      dom.splitDesk.hidden = true;
      if (typeof dom.splitDesk.removeAttribute === "function") {
        dom.splitDesk.removeAttribute("data-layout");
      }
      dom.splitDesk.innerHTML = "";
      return;
    }

    ensureSplitPaneDefaults();
    var catData = getSplitSelectableCategories();
    var countMap = new Map();
    catData.items.forEach(function (it) {
      countMap.set(String(it.value).toLowerCase(), it.count);
    });

    dom.splitDesk.hidden = false;
    dom.splitDesk.setAttribute("data-layout", state.desktopLayout);
    dom.splitDesk.innerHTML = "";

    var deskFrag = document.createDocumentFragment();
    for (var i = 0; i < count; i += 1) {
      (function (paneIdx) {
        var pane = document.createElement("section");
        pane.className = "split-pane";
        pane.setAttribute("data-pane-index", String(paneIdx));
        pane.setAttribute("aria-label", "Panel Split " + (paneIdx + 1));

        var header = document.createElement("div");
        header.className = "split-pane-header";

        var badge = document.createElement("span");
        badge.className = "split-pane-badge";
        badge.textContent = "PANEL " + (paneIdx + 1);

        var field = document.createElement("div");
        field.className = "hw-select split-pane-select";

        var nativeSel = document.createElement("select");
        nativeSel.className = "hw-select-native";
        nativeSel.setAttribute("tabindex", "-1");
        nativeSel.setAttribute("aria-hidden", "true");
        catData.items.forEach(function (it) {
          var opt = document.createElement("option");
          opt.value = it.value;
          opt.textContent = it.label;
          nativeSel.appendChild(opt);
        });
        nativeSel.value = state.splitPaneCategories[paneIdx] || "all";

        var trigger = document.createElement("button");
        trigger.type = "button";
        trigger.className = "hw-select-trigger";
        trigger.setAttribute("aria-haspopup", "listbox");
        trigger.setAttribute("aria-expanded", "false");
        trigger.setAttribute("aria-label", "Pilih kategori Panel " + (paneIdx + 1));

        var valSpan = document.createElement("span");
        valSpan.className = "hw-select-value";
        valSpan.textContent = "Semua";

        var chev = document.createElement("span");
        chev.className = "hw-select-chevron";
        chev.setAttribute("aria-hidden", "true");
        chev.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9" /></svg>';

        trigger.appendChild(valSpan);
        trigger.appendChild(chev);

        var menu = document.createElement("div");
        menu.className = "hw-select-menu";
        menu.setAttribute("role", "listbox");
        menu.hidden = true;

        field.appendChild(nativeSel);
        field.appendChild(trigger);
        field.appendChild(menu);

        dynamicHardwareSelects.push({ field: field, trigger: trigger, menu: menu });
        setupHardwareSelectEvents(field, trigger, menu);

        nativeSel.addEventListener("change", function () {
          state.splitPaneCategories[paneIdx] = nativeSel.value || "all";
          saveUiState();
          renderSettingsSplitConfig();
          renderGrid();
        });

        renderHardwareSelect(
          nativeSel,
          valSpan,
          menu,
          field,
          trigger,
          countMap,
          function (nextVal) {
            state.splitPaneCategories[paneIdx] = nextVal || "all";
            saveUiState();
            renderSettingsSplitConfig();
            renderGrid();
          }
        );

        header.appendChild(badge);
        header.appendChild(field);

        var paneGrid = document.createElement("div");
        paneGrid.className = "split-pane-grid";

        var paneSounds = getSoundsForSplitPane(state.splitPaneCategories[paneIdx]);
        if (paneSounds.length === 0) {
          var emptyBox = document.createElement("div");
          emptyBox.className = "split-pane-empty";
          emptyBox.textContent = state.searchQuery.trim()
            ? "Tidak ada sound cocok di kategori ini."
            : "Belum ada sound di kategori ini.";
          paneGrid.appendChild(emptyBox);
        } else {
          paneSounds.forEach(function (sound) {
            var card = createPadElement(sound);
            registerPadElement(sound.id, card);
            paneGrid.appendChild(card);
          });
        }

        pane.appendChild(header);
        pane.appendChild(paneGrid);
        deskFrag.appendChild(pane);
      })(i);
    }

    dom.splitDesk.appendChild(deskFrag);
  }

  function setMobileToolsOpen(open, skipSave) {
    if (!dom.appShell) return;
    var isOpen = Boolean(open);
    state.mobileToolsOpen = isOpen;
    dom.appShell.classList.toggle("is-mobile-tools-open", isOpen);
    if (dom.mobileToolsToggle) {
      dom.mobileToolsToggle.classList.toggle("is-active", isOpen);
      dom.mobileToolsToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
    }
    if (dom.mobileToolsToggleLabel) {
      dom.mobileToolsToggleLabel.textContent = isOpen ? "Tutup" : "Menu";
    }
    if (!skipSave) {
      saveUiState();
    }
  }

  function syncMobileToolsIndicator() {
    if (!dom.mobileToolsDot) return;
    var hasActiveFilter = state.selectedType !== "all"
      || Boolean(state.searchQuery && state.searchQuery.trim())
      || Boolean(state.queueModeEnabled);
    dom.mobileToolsDot.hidden = !hasActiveFilter;
    if (dom.mobileToolsToggle) {
      dom.mobileToolsToggle.classList.toggle("has-active-filter", hasActiveFilter);
    }
  }

  function renderGrid() {
    var list = getFilteredSounds();
    syncMobileToolsIndicator();
    var viewKey = getViewQueueKey();
    var isQueueView = getViewMode(viewKey) === "queue";
    var queueIds = getQueueIds(viewKey);

    dom.soundGrid.classList.toggle("is-queue-view", isQueueView);
    dom.soundGrid.innerHTML = "";
    padElements.clear();

    if (list.length === 0) {
      if (state.sounds.length === 0) {
        dom.emptyTitle.textContent = "Belum ada sound di deck";
        dom.emptyDesc.textContent = "Tambahkan file audio ke folder sounds/ atau klik tombol Muat Folder di atas.";
        dom.resetFilterBtn.hidden = true;
      } else if (state.selectedCategory !== "all" && !state.searchQuery.trim() && (state.queueOrders[viewKey] || []).length === 0) {
        dom.emptyTitle.textContent = "Belum ada sound di kategori " + state.selectedCategory;
        dom.emptyDesc.textContent = "Tempel link YouTube/TikTok atau upload file audio lokal di bar Tambah Sound untuk memasukkannya ke kategori ini.";
        dom.resetFilterBtn.hidden = false;
      } else {
        dom.emptyTitle.textContent = "Tidak ada sound yang cocok";
        dom.emptyDesc.textContent = "Ubah kata kunci pencarian atau pilih kategori lain untuk menampilkan pad sound.";
        dom.resetFilterBtn.hidden = false;
      }
      dom.emptyState.hidden = false;
      renderSplitDesk();
      renderSettingsSplitConfig();
      padElements.forEach(function (_list, sid) {
        syncPadVisuals(sid);
      });
      syncQueuePanelUI();
      syncUrlImportBarUI();
      return;
    }

    dom.emptyState.hidden = true;
    var renderList = list.slice().sort(function (a, b) {
      return getQueueIndex(viewKey, a.id) - getQueueIndex(viewKey, b.id);
    });

    var frag = document.createDocumentFragment();
    renderList.forEach(function (sound) {
      var qIdx = Math.max(0, getQueueIndex(viewKey, sound.id));
      var padEl = isQueueView
        ? createQueueRowElement(sound, qIdx, viewKey, queueIds.length)
        : createPadElement(sound);
      registerPadElement(sound.id, padEl);
      frag.appendChild(padEl);
    });
    dom.soundGrid.appendChild(frag);

    renderSplitDesk();
    renderSettingsSplitConfig();
    padElements.forEach(function (_list, sid) {
      syncPadVisuals(sid);
    });
    syncQueuePanelUI();
    syncUrlImportBarUI();
  }

  // =========================================
  // URL Downloader Helper (YouTube / TikTok)
  // =========================================
  function isValidMediaUrl(rawUrl) {
    var trimmed = String(rawUrl || "").trim();
    if (!trimmed) return false;
    try {
      var parsed = new URL(trimmed);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
      var host = parsed.hostname.toLowerCase();
      return (
        host === "youtu.be" ||
        host === "youtube.com" ||
        host.endsWith(".youtube.com") ||
        host === "tiktok.com" ||
        host.endsWith(".tiktok.com")
      );
    } catch (_err) {
      return false;
    }
  }

  function setUrlImportBarOpen(open, skipSave) {
    if (!dom.urlImportBar) return;
    var isOpen = Boolean(open);
    state.urlImportOpen = isOpen;
    dom.urlImportBar.classList.toggle("is-open", isOpen);
    if (dom.urlImportToggle) {
      dom.urlImportToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
    }
    if (dom.urlImportToggleLabel) {
      dom.urlImportToggleLabel.textContent = isOpen ? "Tutup" : "Buka";
    }
    if (!skipSave) {
      saveUiState();
    }
  }

  function showUrlInlineAlert(message) {
    if (!dom.urlInlineAlert || !dom.urlInlineAlertText) return;
    setMobileToolsOpen(true, true);
    setUrlImportBarOpen(true, true);
    dom.urlInlineAlertText.textContent = message;
    dom.urlInlineAlert.hidden = false;
  }

  function clearUrlInlineAlert() {
    if (!dom.urlInlineAlert || !dom.urlInlineAlertText) return;
    dom.urlInlineAlert.hidden = true;
    dom.urlInlineAlertText.textContent = "";
  }

  function syncHelperStatusUI(mode) {
    if (!dom.helperStatusPill || !dom.helperStatusText) return;
    dom.helperStatusPill.classList.remove("is-checking", "is-online", "is-offline");
    if (mode === "online") {
      state.helperOnline = true;
      dom.helperStatusPill.classList.add("is-online");
      dom.helperStatusText.textContent = "Helper siap";
    } else if (mode === "offline") {
      state.helperOnline = false;
      dom.helperStatusPill.classList.add("is-offline");
      dom.helperStatusText.textContent = "Helper offline";
    } else {
      dom.helperStatusPill.classList.add("is-checking");
      dom.helperStatusText.textContent = "Memeriksa helper...";
    }
    if (dom.localUploadOfflineNote) {
      dom.localUploadOfflineNote.hidden = state.importMode !== "local" || Boolean(state.helperOnline);
    }
  }

  function checkHelperHealth() {
    if (typeof window.fetch !== "function") {
      syncHelperStatusUI("offline");
      return Promise.resolve(false);
    }

    var controller = typeof AbortController === "function" ? new AbortController() : null;
    var timer = controller ? window.setTimeout(function () { controller.abort(); }, 2500) : null;

    return window.fetch(LOCAL_HELPER_ORIGIN + "/api/health", {
      method: "GET",
      cache: "no-store",
      signal: controller ? controller.signal : undefined
    }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    }).then(function (json) {
      var ok = Boolean(json && json.ok);
      state.helperSupportsUpload = Boolean(ok && Array.isArray(json.features) && json.features.indexOf("upload") !== -1);
      syncHelperStatusUI(ok ? "online" : "offline");
      return ok;
    }).catch(function () {
      state.helperSupportsUpload = false;
      syncHelperStatusUI("offline");
      return false;
    }).finally(function () {
      if (timer) window.clearTimeout(timer);
    });
  }

  function populateUrlCategoryOptions() {
    if (!dom.urlCategorySelect) return;
    var isEfekContext = state.selectedType === "efek" || (dom.urlTypeSelect && dom.urlTypeSelect.value === "efek");
    var existingNames = [];
    var seen = new Set();
    state.sounds.forEach(function (s) {
      var cat = formatCategoryLabel(s.category || "Umum");
      var key = cat.toLowerCase();
      if (isEfekContext && key === "backsound") return;
      if (!seen.has(key)) {
        seen.add(key);
        existingNames.push(cat);
      }
    });

    (state.configuredCategories || []).forEach(function (catName) {
      var cat = formatCategoryLabel(catName);
      var key = cat.toLowerCase();
      if (isEfekContext && key === "backsound") return;
      if (key && !seen.has(key)) {
        seen.add(key);
        existingNames.push(cat);
      }
    });

    existingNames.sort(compareCategoryNames);

    if (existingNames.length === 0) {
      existingNames.push(isEfekContext ? "Efek Acara" : "Vibes Song");
    }

    var prevVal = dom.urlCategorySelect.value || state.urlTargetCategory;
    dom.urlCategorySelect.innerHTML = "";
    existingNames.forEach(function (name) {
      var opt = document.createElement("option");
      opt.value = name;
      opt.textContent = name;
      dom.urlCategorySelect.appendChild(opt);
    });

    if (prevVal && existingNames.indexOf(prevVal) !== -1) {
      dom.urlCategorySelect.value = prevVal;
    } else if (isEfekContext && existingNames.indexOf("Efek Acara") !== -1) {
      dom.urlCategorySelect.value = "Efek Acara";
    } else if (!isEfekContext && existingNames.indexOf("Vibes Song") !== -1) {
      dom.urlCategorySelect.value = "Vibes Song";
    } else if (existingNames.length > 0) {
      dom.urlCategorySelect.value = existingNames[0];
    }
  }

  function closeAllHardwareSelects(exceptField) {
    var pairs = [
      { field: dom.categoryMobileField, trigger: dom.categoryMobileTrigger, menu: dom.categoryMobileMenu },
      { field: dom.urlCategoryField, trigger: dom.urlCategoryTrigger, menu: dom.urlCategoryMenu },
      { field: dom.urlTypeField, trigger: dom.urlTypeTrigger, menu: dom.urlTypeMenu }
    ].concat(dynamicHardwareSelects || []);
    pairs.forEach(function (pair) {
      if (!pair.field || pair.field === exceptField) return;
      pair.field.classList.remove("is-open");
      if (pair.menu) pair.menu.hidden = true;
      if (pair.trigger) pair.trigger.setAttribute("aria-expanded", "false");
    });
  }

  function toggleHardwareSelect(fieldEl, triggerEl, menuEl, focusSelected) {
    if (!fieldEl || !triggerEl || !menuEl || fieldEl.hidden) return;
    var willOpen = menuEl.hidden;
    closeAllHardwareSelects(willOpen ? fieldEl : null);
    fieldEl.classList.toggle("is-open", willOpen);
    menuEl.hidden = !willOpen;
    triggerEl.setAttribute("aria-expanded", willOpen ? "true" : "false");
    if (willOpen && focusSelected) {
      var selected = menuEl.querySelector(".hw-select-option.is-selected") || menuEl.querySelector(".hw-select-option");
      if (selected && typeof selected.focus === "function") {
        selected.focus();
      }
    }
  }

  function renderHardwareSelect(selectEl, valueEl, menuEl, fieldEl, triggerEl, countMap, onSelect) {
    if (!selectEl) return;
    var optionNodes = Array.prototype.slice.call(selectEl.options || selectEl.children || []);
    var currentVal = selectEl.value;
    if (!currentVal && optionNodes.length > 0) {
      currentVal = optionNodes[0].value;
      selectEl.value = currentVal;
    }

    var activeOption = optionNodes.find(function (opt) { return opt.value === currentVal; }) || optionNodes[0];
    if (valueEl && activeOption) {
      valueEl.textContent = activeOption.textContent || activeOption.value;
    }

    if (!menuEl) return;
    menuEl.innerHTML = "";
    optionNodes.forEach(function (opt) {
      var isSelected = opt.value === currentVal;
      var itemBtn = document.createElement("button");
      itemBtn.type = "button";
      itemBtn.className = "hw-select-option" + (isSelected ? " is-selected" : "");
      itemBtn.setAttribute("role", "option");
      itemBtn.setAttribute("aria-selected", isSelected ? "true" : "false");
      itemBtn.setAttribute("data-value", opt.value);

      var labelSpan = document.createElement("span");
      labelSpan.className = "hw-select-option-label";
      labelSpan.textContent = opt.textContent || opt.value;
      itemBtn.appendChild(labelSpan);

      var metaSpan = document.createElement("span");
      metaSpan.className = "hw-select-option-meta";

      if (countMap && countMap.has(String(opt.value).toLowerCase())) {
        var countBadge = document.createElement("span");
        countBadge.className = "hw-select-count";
        countBadge.textContent = String(countMap.get(String(opt.value).toLowerCase()));
        metaSpan.appendChild(countBadge);
      }

      var checkWrap = document.createElement("span");
      checkWrap.className = "hw-select-check";
      checkWrap.setAttribute("aria-hidden", "true");
      checkWrap.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12" /></svg>';
      metaSpan.appendChild(checkWrap);

      itemBtn.appendChild(metaSpan);

      itemBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        selectEl.value = opt.value;
        closeAllHardwareSelects(null);
        if (typeof onSelect === "function") {
          onSelect(opt.value);
        } else {
          syncUrlImportBarUI();
        }
        if (triggerEl && typeof triggerEl.focus === "function") {
          triggerEl.focus();
        }
      });

      menuEl.appendChild(itemBtn);
    });
  }

  function setupHardwareSelectEvents(fieldEl, triggerEl, menuEl) {
    if (!fieldEl || !triggerEl || !menuEl) return;

    triggerEl.addEventListener("click", function (ev) {
      ev.stopPropagation();
      toggleHardwareSelect(fieldEl, triggerEl, menuEl, false);
    });

    triggerEl.addEventListener("keydown", function (ev) {
      if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        ev.preventDefault();
        if (menuEl.hidden) {
          toggleHardwareSelect(fieldEl, triggerEl, menuEl, true);
        }
      } else if (ev.key === "Escape" && !menuEl.hidden) {
        ev.preventDefault();
        closeAllHardwareSelects(null);
      }
    });

    menuEl.addEventListener("keydown", function (ev) {
      var options = Array.prototype.slice.call(menuEl.querySelectorAll(".hw-select-option"));
      var curIdx = options.indexOf(document.activeElement);
      if (ev.key === "ArrowDown") {
        ev.preventDefault();
        var nextOpt = options[(curIdx + 1) % Math.max(1, options.length)];
        if (nextOpt && typeof nextOpt.focus === "function") nextOpt.focus();
      } else if (ev.key === "ArrowUp") {
        ev.preventDefault();
        var prevOpt = options[(curIdx - 1 + options.length) % Math.max(1, options.length)];
        if (prevOpt && typeof prevOpt.focus === "function") prevOpt.focus();
      } else if (ev.key === "Escape") {
        ev.preventDefault();
        closeAllHardwareSelects(null);
        if (typeof triggerEl.focus === "function") triggerEl.focus();
      }
    });
  }

  function formatFileSize(bytes) {
    var num = Number(bytes) || 0;
    if (num >= 1024 * 1024) {
      return (num / (1024 * 1024)).toFixed(1) + " MB";
    }
    if (num >= 1024) {
      return Math.round(num / 1024) + " KB";
    }
    return num + " B";
  }

  function isSupportedLocalAudioFile(file) {
    if (!file) return false;
    var name = String(file.name || "");
    var type = String(file.type || "");
    return SUPPORTED_AUDIO_RE.test(name) || /^audio\//i.test(type);
  }

  function setImportMode(mode, skipSave) {
    var nextMode = mode === "local" ? "local" : "url";
    state.importMode = nextMode;
    (dom.importModeButtons || []).forEach(function (btn) {
      var active = btn.getAttribute("data-import-mode") === nextMode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
    clearUrlInlineAlert();
    syncUrlImportBarUI();
    if (!skipSave) {
      saveUiState();
    }
  }

  function handleLocalFilesSelected(fileList) {
    var incoming = Array.prototype.slice.call(fileList || []);
    if (incoming.length === 0) return;

    var invalidFormatFile = incoming.find(function (f) {
      return !isSupportedLocalAudioFile(f);
    });
    if (invalidFormatFile) {
      showUrlInlineAlert("Format file tidak didukung: " + invalidFormatFile.name + ". Gunakan file audio (.mp3, .m4a, .wav, .ogg, .flac, .aac, .webm).");
      return;
    }

    var oversizedFile = incoming.find(function (f) {
      return f.size > MAX_LOCAL_UPLOAD_BYTES;
    });
    if (oversizedFile) {
      showUrlInlineAlert("Ukuran file melebihi batas 150 MB: " + oversizedFile.name);
      return;
    }

    state.selectedLocalFiles = incoming;
    clearUrlInlineAlert();
    syncUrlImportBarUI();
  }

  function clearSelectedLocalFiles() {
    state.selectedLocalFiles = [];
    if (dom.localFileInput) {
      dom.localFileInput.value = "";
    }
    syncUrlImportBarUI();
  }

  function syncUrlImportBarUI() {
    if (!dom.urlImportBar) return;

    var isLocalMode = state.importMode === "local";
    var needsCategoryPicker = state.selectedCategory === "all" || state.desktopLayout !== "single";
    populateUrlCategoryOptions();

    var catCountsMap = new Map();
    (state.configuredCategories || []).forEach(function (cat) {
      var k = String(cat || "").toLowerCase();
      if (k && !catCountsMap.has(k)) catCountsMap.set(k, 0);
    });
    state.sounds.forEach(function (s) {
      var k = String(s.category || "Umum").toLowerCase();
      catCountsMap.set(k, (catCountsMap.get(k) || 0) + 1);
    });

    if (dom.urlCategoryField) {
      dom.urlCategoryField.hidden = !needsCategoryPicker;
      if (!needsCategoryPicker) {
        closeAllHardwareSelects(dom.urlTypeField);
      }
    }
    if (dom.urlCategorySelect) {
      dom.urlCategorySelect.hidden = !needsCategoryPicker;
    }

    if (dom.urlFieldWrap) {
      dom.urlFieldWrap.hidden = isLocalMode;
    }
    if (dom.localFileField) {
      dom.localFileField.hidden = !isLocalMode;
    }
    if (dom.apiKeyOpenBtn) {
      dom.apiKeyOpenBtn.hidden = isLocalMode;
    }
    if (dom.localUploadOfflineNote) {
      dom.localUploadOfflineNote.hidden = !isLocalMode || Boolean(state.helperOnline);
    }

    var files = state.selectedLocalFiles || [];
    if (dom.localFileDropzone) {
      dom.localFileDropzone.classList.toggle("has-files", files.length > 0);
    }
    if (dom.localFileLabel && dom.localFileMeta && dom.localFileClear) {
      if (files.length === 0) {
        dom.localFileLabel.textContent = "Pilih file audio lokal atau seret ke sini...";
        dom.localFileMeta.hidden = true;
        dom.localFileMeta.textContent = "";
        dom.localFileClear.hidden = true;
      } else if (files.length === 1) {
        dom.localFileLabel.textContent = files[0].name;
        dom.localFileMeta.textContent = formatFileSize(files[0].size);
        dom.localFileMeta.hidden = false;
        dom.localFileClear.hidden = false;
      } else {
        var totalBytes = files.reduce(function (sum, f) { return sum + (Number(f.size) || 0); }, 0);
        dom.localFileLabel.textContent = files.length + " file audio dipilih";
        dom.localFileMeta.textContent = formatFileSize(totalBytes);
        dom.localFileMeta.hidden = false;
        dom.localFileClear.hidden = false;
      }
    }

    if (dom.urlNameInput) {
      if (isLocalMode && files.length > 1) {
        dom.urlNameInput.disabled = true;
        dom.urlNameInput.placeholder = "Otomatis dari nama file (multi-upload)";
      } else {
        dom.urlNameInput.disabled = false;
        dom.urlNameInput.placeholder = isLocalMode && files.length === 1
          ? "Nama sound (default: " + extractDefaultName(files[0].name) + ")"
          : "Nama sound (opsional)";
      }
    }

    renderHardwareSelect(
      dom.urlCategorySelect,
      dom.urlCategoryValue,
      dom.urlCategoryMenu,
      dom.urlCategoryField,
      dom.urlCategoryTrigger,
      catCountsMap,
      function (nextVal) {
        state.urlTargetCategory = nextVal || "";
        saveUiState();
        syncUrlImportBarUI();
      }
    );
    renderHardwareSelect(
      dom.urlTypeSelect,
      dom.urlTypeValue,
      dom.urlTypeMenu,
      dom.urlTypeField,
      dom.urlTypeTrigger,
      null,
      function (nextVal) {
        state.urlTargetType = nextVal === "efek" ? "efek" : "sound";
        saveUiState();
        syncUrlImportBarUI();
      }
    );

    var targetCategory = needsCategoryPicker
      ? (dom.urlCategorySelect ? dom.urlCategorySelect.value : "Vibes Song")
      : state.selectedCategory;

    if (dom.urlTargetLabel) {
      dom.urlTargetLabel.textContent = "Ke kategori: " + targetCategory;
    }

    if (dom.urlSubmitIcon) {
      dom.urlSubmitIcon.innerHTML = isLocalMode
        ? '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" />'
        : '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />';
    }

    if (dom.urlSubmitBtn && dom.urlSubmitLabel) {
      var isBusy = state.isDownloading || state.isUploadingLocal;
      dom.urlSubmitBtn.disabled = isBusy;
      if (state.isUploadingLocal) {
        dom.urlSubmitLabel.textContent = state.localUploadProgressText || "Mengupload...";
      } else if (state.isDownloading) {
        dom.urlSubmitLabel.textContent = "Mengunduh...";
      } else if (isLocalMode) {
        dom.urlSubmitLabel.textContent = needsCategoryPicker
          ? "Upload & Masuk Kategori"
          : "Upload ke " + targetCategory;
      } else {
        dom.urlSubmitLabel.textContent = needsCategoryPicker
          ? "Unduh & Masuk Kategori"
          : "Unduh ke " + targetCategory;
      }
    }
  }

  function appendDownloadedSound(rawEntry, displayName) {
    var entry = rawEntry || {};
    var type = String(entry.type || "sound").toLowerCase() === "efek" ? "efek" : "sound";
    var category = formatCategoryLabel(entry.category || "Umum");
    var key = entry.key ? String(entry.key).toUpperCase() : (entry.hotkey ? String(entry.hotkey).toUpperCase() : "");
    var name = entry.name ? String(entry.name).trim() : (displayName || extractDefaultName(entry.path));
    var newSound = {
      id: "pad-dl-" + Date.now() + "-" + state.sounds.length,
      path: entry.path,
      name: name,
      type: type,
      category: category,
      key: key,
      loop: Boolean(entry.loop),
      folderName: extractFolderName(entry.path)
    };

    state.sounds.push(newSound);

    if (!state.queueOrders[ALL_QUEUE_KEY]) {
      state.queueOrders[ALL_QUEUE_KEY] = [];
      state.queueLabels[ALL_QUEUE_KEY] = "Semua Sound";
    }
    state.queueOrders[ALL_QUEUE_KEY].push(newSound.id);

    var catKey = category.toLowerCase();
    if (!state.queueOrders[catKey]) {
      state.queueOrders[catKey] = [];
    }
    state.queueLabels[catKey] = category;
    state.queueOrders[catKey].push(newSound.id);

    if (state.selectedType !== "all" && state.selectedType !== type) {
      state.selectedType = "all";
      setActiveTypeButton("all");
    }
    state.selectedCategory = category;

    if (newSound.path) {
      state.persistedDeletedSounds = (state.persistedDeletedSounds || []).filter(function (p) {
        return p !== newSound.path;
      });
    }
    state.persistedDeletedCategories = (state.persistedDeletedCategories || []).filter(function (c) {
      return c !== catKey;
    });

    state.lastCue = "Ditambahkan ke " + category + ": " + newSound.name;
    saveUiState();
    updateTypeCounts();
    renderCategoryChips();
    renderGrid();
    syncGlobalStatusUI();
    syncQueuePanelUI();
    return newSound;
  }

  function readStorage(key) {
    try {
      return window.localStorage ? String(window.localStorage.getItem(key) || "") : "";
    } catch (_err) {
      return "";
    }
  }

  function writeStorage(key, val) {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(key, String(val));
      }
    } catch (_err) {
      // Ignore storage quota / privacy mode errors
    }
  }

  function removeStorage(key) {
    try {
      if (window.localStorage) {
        window.localStorage.removeItem(key);
      }
    } catch (_err) {
      // Ignore storage errors
    }
  }

  function loadUiState() {
    var raw = readStorage(STORAGE_UI_STATE);
    if (!raw) return {};
    try {
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch (_err) {
      return {};
    }
  }

  function saveUiState() {
    var cleanQueuePaths = {};
    Object.keys(state.queueOrderPaths || {}).forEach(function (qKey) {
      var arr = state.queueOrderPaths[qKey];
      if (!Array.isArray(arr) || arr.length === 0) return;
      var filtered = arr.filter(function (p) {
        return typeof p === "string" && p && p.indexOf("blob:") !== 0;
      });
      if (filtered.length > 0) cleanQueuePaths[qKey] = filtered;
    });

    var cleanPadLoops = {};
    Object.keys(state.padLoopOverrides || {}).forEach(function (p) {
      if (typeof p === "string" && p && p.indexOf("blob:") !== 0) {
        cleanPadLoops[p] = Boolean(state.padLoopOverrides[p]);
      }
    });

    var cleanViewModes = {};
    Object.keys(state.viewModes || {}).forEach(function (qKey) {
      var m = state.viewModes[qKey];
      if (m === "grid" || m === "queue") {
        cleanViewModes[qKey] = m;
      }
    });

    var payload = {
      masterVolume: clamp(Number(state.masterVolume), 0, 1),
      fadeInMs: clamp(Number(state.fadeInMs), 0, 2000),
      fadeOutMs: clamp(Number(state.fadeOutMs), 100, 3000),
      mobileToolsOpen: Boolean(state.mobileToolsOpen),
      urlImportOpen: Boolean(state.urlImportOpen),
      showUrlBar: Boolean(state.showUrlBar),
      proMode: Boolean(state.proMode),
      keepScreenAwake: Boolean(state.keepScreenAwake),
      backgroundMode: Boolean(state.backgroundMode),
      desktopLayout: state.desktopLayout === "split-2" || state.desktopLayout === "split-2x2" || state.desktopLayout === "split-4"
        ? state.desktopLayout
        : "single",
      splitPaneCategories: Array.isArray(state.splitPaneCategories) ? state.splitPaneCategories.slice(0, 4) : ["", "", "", ""],
      selectedType: state.selectedType === "efek" || state.selectedType === "sound" ? state.selectedType : "all",
      selectedCategory: String(state.selectedCategory || "all"),
      searchQuery: String(state.searchQuery || ""),
      queueModeEnabled: Boolean(state.queueModeEnabled),
      queueLoop: Boolean(state.queueLoop),
      viewModes: cleanViewModes,
      queueOrderPaths: cleanQueuePaths,
      padLoops: cleanPadLoops,
      urlTargetCategory: String(state.urlTargetCategory || ""),
      urlTargetType: state.urlTargetType === "efek" ? "efek" : "sound",
      importMode: state.importMode === "local" ? "local" : "url",
      urlDraftUrl: String(state.urlDraftUrl || ""),
      urlDraftName: String(state.urlDraftName || ""),
      addedCategories: (state.persistedAddedCategories || []).slice(),
      deletedCategories: (state.persistedDeletedCategories || []).slice(),
      deletedSoundPaths: (state.persistedDeletedSounds || []).filter(function (p) {
        return typeof p === "string" && p && p.indexOf("blob:") !== 0;
      })
    };

    writeStorage(STORAGE_UI_STATE, JSON.stringify(payload));
  }

  function hydrateStateFromStorage() {
    var saved = loadUiState();

    if (typeof saved.masterVolume === "number" && Number.isFinite(saved.masterVolume)) {
      state.masterVolume = clamp(saved.masterVolume, 0, 1);
    }
    if (typeof saved.fadeInMs === "number" && Number.isFinite(saved.fadeInMs)) {
      state.fadeInMs = clamp(saved.fadeInMs, 0, 2000);
    }
    if (typeof saved.fadeOutMs === "number" && Number.isFinite(saved.fadeOutMs)) {
      state.fadeOutMs = clamp(saved.fadeOutMs, 100, 3000);
    }

    if (saved.selectedType === "all" || saved.selectedType === "efek" || saved.selectedType === "sound") {
      state.selectedType = saved.selectedType;
    }
    if (typeof saved.selectedCategory === "string" && saved.selectedCategory.trim()) {
      state.selectedCategory = saved.selectedCategory.trim();
    }
    if (typeof saved.searchQuery === "string") {
      state.searchQuery = saved.searchQuery;
    }

    if (typeof saved.mobileToolsOpen === "boolean") state.mobileToolsOpen = saved.mobileToolsOpen;
    if (typeof saved.urlImportOpen === "boolean") state.urlImportOpen = saved.urlImportOpen;
    if (typeof saved.showUrlBar === "boolean") state.showUrlBar = saved.showUrlBar;
    if (typeof saved.proMode === "boolean") state.proMode = saved.proMode;
    if (typeof saved.keepScreenAwake === "boolean") state.keepScreenAwake = saved.keepScreenAwake;
    if (typeof saved.backgroundMode === "boolean") state.backgroundMode = saved.backgroundMode;
    if (saved.desktopLayout === "single" || saved.desktopLayout === "split-2" || saved.desktopLayout === "split-2x2" || saved.desktopLayout === "split-4") {
      state.desktopLayout = saved.desktopLayout;
    }
    if (Array.isArray(saved.splitPaneCategories)) {
      state.splitPaneCategories = [0, 1, 2, 3].map(function (idx) {
        var v = saved.splitPaneCategories[idx];
        return typeof v === "string" ? v.trim() : "";
      });
    }
    if (typeof saved.queueModeEnabled === "boolean") state.queueModeEnabled = saved.queueModeEnabled;
    if (typeof saved.queueLoop === "boolean") state.queueLoop = saved.queueLoop;

    if (saved.viewModes && typeof saved.viewModes === "object" && !Array.isArray(saved.viewModes)) {
      var vModes = {};
      Object.keys(saved.viewModes).forEach(function (k) {
        if (saved.viewModes[k] === "grid" || saved.viewModes[k] === "queue") {
          vModes[k] = saved.viewModes[k];
        }
      });
      state.viewModes = vModes;
    }

    if (saved.queueOrderPaths && typeof saved.queueOrderPaths === "object" && !Array.isArray(saved.queueOrderPaths)) {
      var qPaths = {};
      Object.keys(saved.queueOrderPaths).forEach(function (k) {
        if (Array.isArray(saved.queueOrderPaths[k])) {
          var cleanArr = saved.queueOrderPaths[k].filter(function (p) {
            return typeof p === "string" && p && p.indexOf("blob:") !== 0;
          });
          if (cleanArr.length > 0) qPaths[k] = cleanArr;
        }
      });
      state.queueOrderPaths = qPaths;
    }

    if (saved.padLoops && typeof saved.padLoops === "object" && !Array.isArray(saved.padLoops)) {
      var loops = {};
      Object.keys(saved.padLoops).forEach(function (p) {
        if (typeof p === "string" && p && p.indexOf("blob:") !== 0 && typeof saved.padLoops[p] === "boolean") {
          loops[p] = saved.padLoops[p];
        }
      });
      state.padLoopOverrides = loops;
    }

    if (typeof saved.urlTargetCategory === "string") state.urlTargetCategory = saved.urlTargetCategory;
    if (saved.urlTargetType === "efek" || saved.urlTargetType === "sound") state.urlTargetType = saved.urlTargetType;
    if (saved.importMode === "local" || saved.importMode === "url") state.importMode = saved.importMode;
    if (typeof saved.urlDraftUrl === "string") state.urlDraftUrl = saved.urlDraftUrl;
    if (typeof saved.urlDraftName === "string") state.urlDraftName = saved.urlDraftName;

    if (Array.isArray(saved.addedCategories)) {
      var seenAdd = new Set();
      state.persistedAddedCategories = [];
      saved.addedCategories.forEach(function (cat) {
        var fmt = formatCategoryLabel(cat);
        var lower = fmt.toLowerCase();
        if (fmt && lower !== "semua" && lower !== "all" && !seenAdd.has(lower)) {
          seenAdd.add(lower);
          state.persistedAddedCategories.push(fmt);
        }
      });
    }

    if (Array.isArray(saved.deletedCategories)) {
      var seenDelCat = new Set();
      state.persistedDeletedCategories = [];
      saved.deletedCategories.forEach(function (cat) {
        var lower = String(cat || "").trim().toLowerCase();
        if (lower && !seenDelCat.has(lower)) {
          seenDelCat.add(lower);
          state.persistedDeletedCategories.push(lower);
        }
      });
    }

    if (Array.isArray(saved.deletedSoundPaths)) {
      var seenDelPath = new Set();
      state.persistedDeletedSounds = [];
      saved.deletedSoundPaths.forEach(function (p) {
        if (typeof p === "string" && p && p.indexOf("blob:") !== 0 && !seenDelPath.has(p)) {
          seenDelPath.add(p);
          state.persistedDeletedSounds.push(p);
        }
      });
    }
  }

  function applyPersistedLibraryOverrides(baseSounds) {
    var rawSoundPathSet = new Set();
    var rawCatLowerSet = new Set();

    (baseSounds || []).forEach(function (s) {
      if (s && s.path) rawSoundPathSet.add(s.path);
      if (s && s.category) rawCatLowerSet.add(String(s.category).trim().toLowerCase());
    });
    (state.configuredCategories || []).forEach(function (cat) {
      var k = String(cat || "").trim().toLowerCase();
      if (k) rawCatLowerSet.add(k);
    });

    state.persistedDeletedSounds = (state.persistedDeletedSounds || []).filter(function (p) {
      return rawSoundPathSet.has(p);
    });
    state.persistedDeletedCategories = (state.persistedDeletedCategories || []).filter(function (c) {
      return rawCatLowerSet.has(c);
    });

    var deletedSoundSet = new Set(state.persistedDeletedSounds);
    var deletedCatSet = new Set(state.persistedDeletedCategories);

    state.persistedAddedCategories = (state.persistedAddedCategories || []).filter(function (cat) {
      var lower = String(cat || "").trim().toLowerCase();
      return lower && !rawCatLowerSet.has(lower) && !deletedCatSet.has(lower);
    });

    var filteredConfigured = (state.configuredCategories || []).filter(function (cat) {
      return !deletedCatSet.has(String(cat || "").trim().toLowerCase());
    });
    var seenCats = new Set(filteredConfigured.map(function (c) { return String(c || "").trim().toLowerCase(); }));
    state.persistedAddedCategories.forEach(function (cat) {
      var lower = String(cat || "").trim().toLowerCase();
      if (lower && !seenCats.has(lower)) {
        seenCats.add(lower);
        filteredConfigured.push(cat);
      }
    });
    state.configuredCategories = filteredConfigured;

    var loops = state.padLoopOverrides || {};
    var nextSounds = (baseSounds || []).filter(function (s) {
      if (deletedSoundSet.has(s.path)) return false;
      if (deletedCatSet.has(String(s.category || "").trim().toLowerCase())) return false;
      return true;
    });

    nextSounds.forEach(function (s) {
      if (Object.prototype.hasOwnProperty.call(loops, s.path)) {
        s.loop = Boolean(loops[s.path]);
      }
    });

    return nextSounds;
  }

  function resetAllUiSettings() {
    fadeStopAll();
    removeStorage(STORAGE_UI_STATE);

    state.masterVolume = clamp(Number(defaults.masterVolume ?? 0.85), 0, 1);
    state.fadeInMs = clamp(Number(defaults.fadeInMs ?? 300), 0, 2000);
    state.fadeOutMs = clamp(Number(defaults.fadeOutMs ?? 800), 100, 3000);
    state.selectedType = "all";
    state.selectedCategory = "all";
    state.searchQuery = "";
    state.queueModeEnabled = false;
    state.queueLoop = true;
    state.viewModes = {};
    state.queueOrderPaths = {};
    state.padLoopOverrides = {};
    state.persistedAddedCategories = [];
    state.persistedDeletedCategories = [];
    state.persistedDeletedSounds = [];
    state.mobileToolsOpen = false;
    state.urlImportOpen = false;
    state.showUrlBar = true;
    state.proMode = false;
    state.keepScreenAwake = true;
    state.backgroundMode = true;
    state.desktopLayout = "single";
    state.splitPaneCategories = ["", "", "", ""];
    state.urlTargetCategory = "";
    state.urlTargetType = "sound";
    state.importMode = "url";
    state.selectedLocalFiles = [];
    state.urlDraftUrl = "";
    state.urlDraftName = "";
    state.configuredCategories = Array.isArray(rawConfig.categories)
      ? rawConfig.categories.map(formatCategoryLabel).filter(Boolean)
      : [];
    state.sounds = normalizeSoundEntries(rawConfig.sounds);
    state.lastCue = "Ketuk pad untuk mainkan audio";

    rebuildQueues();

    var volPct = Math.round(state.masterVolume * 100);
    if (dom.masterVolumeSlider) dom.masterVolumeSlider.value = String(volPct);
    if (dom.masterVolumeVal) dom.masterVolumeVal.textContent = volPct + "%";
    if (dom.fadeInSlider) dom.fadeInSlider.value = String(state.fadeInMs);
    if (dom.fadeInVal) dom.fadeInVal.textContent = formatSeconds(state.fadeInMs);
    if (dom.fadeOutSlider) dom.fadeOutSlider.value = String(state.fadeOutMs);
    if (dom.fadeOutVal) dom.fadeOutVal.textContent = formatSeconds(state.fadeOutMs);
    if (dom.searchInput) dom.searchInput.value = "";
    if (dom.searchClearBtn) dom.searchClearBtn.hidden = true;
    if (dom.urlInput) dom.urlInput.value = "";
    if (dom.urlNameInput) dom.urlNameInput.value = "";
    if (dom.urlTypeSelect) dom.urlTypeSelect.value = "sound";
    if (dom.localFileInput) dom.localFileInput.value = "";

    setActiveTypeButton("all");
    setMobileToolsOpen(false, true);
    setUrlImportBarOpen(false, true);
    setUrlBarVisible(true, true);
    setProMode(false, true);
    setKeepScreenAwake(true, true);
    setBackgroundMode(true, true);
    setImportMode("url", true);
    updateTypeCounts();
    renderCategoryChips();
    syncQueueModeToggleUI();
    setDesktopLayout("single", true);
    syncGlobalStatusUI();
    syncQueuePanelUI();
    syncUrlImportBarUI();
    setMixerOpen(false);
    showToast("info", "Semua pengaturan UI dikembalikan ke default.");
  }

  function syncApiKeyUI() {
    var hasKey = Boolean(state.apiKey && state.apiKey.trim());
    if (dom.apiKeyOpenBtn && dom.apiKeyPillText) {
      dom.apiKeyOpenBtn.classList.toggle("is-configured", hasKey);
      dom.apiKeyOpenBtn.classList.toggle("is-missing", !hasKey);
      dom.apiKeyPillText.textContent = hasKey ? "API Key siap" : "API Key belum diatur";
    }
    if (dom.settingsApiKeyStatus) {
      dom.settingsApiKeyStatus.textContent = hasKey ? "Tersimpan di localStorage browser" : "Belum diatur";
    }
    if (dom.apiKeyClearBtn) {
      dom.apiKeyClearBtn.hidden = !hasKey;
    }
  }

  function showApiKeyInlineAlert(message) {
    if (!dom.apiKeyInlineAlert || !dom.apiKeyInlineAlertText) return;
    dom.apiKeyInlineAlertText.textContent = message;
    dom.apiKeyInlineAlert.hidden = false;
  }

  function clearApiKeyInlineAlert() {
    if (!dom.apiKeyInlineAlert || !dom.apiKeyInlineAlertText) return;
    dom.apiKeyInlineAlert.hidden = true;
    dom.apiKeyInlineAlertText.textContent = "";
  }

  function openApiKeyModal() {
    if (!dom.apiKeyModal) return;
    clearApiKeyInlineAlert();
    if (dom.apiKeyInput) {
      dom.apiKeyInput.value = state.apiKey || "";
      dom.apiKeyInput.type = "password";
    }
    syncApiKeyUI();
    dom.apiKeyModal.hidden = false;
    if (dom.apiKeyInput && typeof dom.apiKeyInput.focus === "function") {
      dom.apiKeyInput.focus();
    }
  }

  function closeApiKeyModal(markPrompted) {
    if (!dom.apiKeyModal) return;
    dom.apiKeyModal.hidden = true;
    clearApiKeyInlineAlert();
    if (markPrompted) {
      writeStorage(STORAGE_API_PROMPTED, "1");
    }
  }

  function handleApiKeySubmit(ev) {
    ev.preventDefault();
    var entered = dom.apiKeyInput ? dom.apiKeyInput.value.trim() : "";
    if (!entered) {
      showApiKeyInlineAlert("API Key tidak boleh kosong.");
      if (dom.apiKeyInput && typeof dom.apiKeyInput.focus === "function") {
        dom.apiKeyInput.focus();
      }
      return;
    }

    state.apiKey = entered;
    writeStorage(STORAGE_API_KEY, entered);
    writeStorage(STORAGE_API_PROMPTED, "1");
    syncApiKeyUI();
    closeApiKeyModal(true);
    clearUrlInlineAlert();
    showToast("success", "API Key disimpan di localStorage browser.");
  }

  function handleApiKeyClear() {
    state.apiKey = "";
    removeStorage(STORAGE_API_KEY);
    writeStorage(STORAGE_API_PROMPTED, "1");
    if (dom.apiKeyInput) {
      dom.apiKeyInput.value = "";
    }
    syncApiKeyUI();
    closeApiKeyModal(true);
    showToast("info", "API Key dihapus dari browser.");
  }

  function showDeleteAlert(message) {
    if (!dom.deleteConfirmAlert || !dom.deleteConfirmAlertText) return;
    dom.deleteConfirmAlertText.textContent = message;
    dom.deleteConfirmAlert.hidden = false;
  }

  function clearDeleteAlert() {
    if (!dom.deleteConfirmAlert || !dom.deleteConfirmAlertText) return;
    dom.deleteConfirmAlert.hidden = true;
    dom.deleteConfirmAlertText.textContent = "";
  }

  function openDeleteConfirmModal(target) {
    if (!target || !dom.deleteConfirmModal) return;
    state.pendingDelete = target;
    clearDeleteAlert();

    var isCategory = target.kind === "category";
    var isBlobSound = !isCategory && target.sound && String(target.sound.path || "").indexOf("blob:") === 0;

    if (isCategory) {
      var catName = String(target.category || "");
      var catLower = catName.toLowerCase();
      var count = state.sounds.filter(function (s) {
        return String(s.category || "").toLowerCase() === catLower;
      }).length;
      if (dom.deleteConfirmTitle) {
        dom.deleteConfirmTitle.textContent = "Hapus Kategori";
      }
      if (dom.deleteConfirmDesc) {
        dom.deleteConfirmDesc.textContent = count > 0
          ? "Yakin ingin menghapus kategori \"" + catName + "\" beserta " + count + " sound di dalamnya?"
          : "Yakin ingin menghapus kategori \"" + catName + "\"?";
      }
      if (dom.deleteConfirmBtn) {
        dom.deleteConfirmBtn.textContent = "Hapus Kategori";
      }
    } else if (target.sound) {
      if (dom.deleteConfirmTitle) {
        dom.deleteConfirmTitle.textContent = "Hapus Sound";
      }
      if (dom.deleteConfirmDesc) {
        dom.deleteConfirmDesc.textContent = "Yakin ingin menghapus sound \"" + target.sound.name + "\" (" + target.sound.category + ")?";
      }
      if (dom.deleteConfirmBtn) {
        dom.deleteConfirmBtn.textContent = "Hapus Sound";
      }
    }

    if (dom.deleteOfflineNote) {
      dom.deleteOfflineNote.hidden = isBlobSound || Boolean(state.helperOnline);
    }

    if (dom.deleteConfirmBtn) dom.deleteConfirmBtn.disabled = false;
    if (dom.deleteCancelBtn) dom.deleteCancelBtn.disabled = false;

    dom.deleteConfirmModal.hidden = false;
    if (dom.deleteCancelBtn && typeof dom.deleteCancelBtn.focus === "function") {
      dom.deleteCancelBtn.focus();
    }
  }

  function closeDeleteConfirmModal() {
    if (!dom.deleteConfirmModal) return;
    if (state.isDeleting) return;
    dom.deleteConfirmModal.hidden = true;
    state.pendingDelete = null;
    clearDeleteAlert();
  }

  function applyLocalDelete(target, persistedOnServer) {
    if (!target) return;

    if (target.kind === "sound" && target.sound) {
      var sid = target.sound.id;
      var sPath = target.sound.path;
      fadeStopPad(sid);
      state.sounds = state.sounds.filter(function (s) {
        return s.id !== sid;
      });
      if (sPath) {
        delete state.padLoopOverrides[sPath];
        Object.keys(state.queueOrderPaths || {}).forEach(function (qKey) {
          if (Array.isArray(state.queueOrderPaths[qKey])) {
            state.queueOrderPaths[qKey] = state.queueOrderPaths[qKey].filter(function (p) {
              return p !== sPath;
            });
          }
        });
        if (!persistedOnServer && String(sPath).indexOf("blob:") !== 0) {
          if (state.persistedDeletedSounds.indexOf(sPath) === -1) {
            state.persistedDeletedSounds.push(sPath);
          }
        } else {
          state.persistedDeletedSounds = state.persistedDeletedSounds.filter(function (p) {
            return p !== sPath;
          });
        }
      }
    } else if (target.kind === "category") {
      var catLower = String(target.category || "").trim().toLowerCase();
      state.sounds.forEach(function (s) {
        if (String(s.category || "").trim().toLowerCase() === catLower) {
          fadeStopPad(s.id);
          if (s.path) delete state.padLoopOverrides[s.path];
        }
      });
      state.sounds = state.sounds.filter(function (s) {
        return String(s.category || "").trim().toLowerCase() !== catLower;
      });
      state.configuredCategories = (state.configuredCategories || []).filter(function (cat) {
        return String(cat || "").trim().toLowerCase() !== catLower;
      });
      state.persistedAddedCategories = (state.persistedAddedCategories || []).filter(function (cat) {
        return String(cat || "").trim().toLowerCase() !== catLower;
      });
      delete state.viewModes[catLower];
      delete state.queueOrderPaths[catLower];
      if (String(state.selectedCategory || "").trim().toLowerCase() === catLower) {
        state.selectedCategory = "all";
      }
      if (!persistedOnServer && catLower && state.persistedDeletedCategories.indexOf(catLower) === -1) {
        state.persistedDeletedCategories.push(catLower);
      } else if (persistedOnServer) {
        state.persistedDeletedCategories = state.persistedDeletedCategories.filter(function (c) {
          return c !== catLower;
        });
      }
    }

    saveUiState();
    rebuildQueues();
    updateTypeCounts();
    renderCategoryChips();
    renderGrid();
    syncGlobalStatusUI();
    syncQueuePanelUI();
    syncUrlImportBarUI();
  }

  function executeConfirmedDelete() {
    var target = state.pendingDelete;
    if (!target || state.isDeleting) return;

    var isCategory = target.kind === "category";
    var isBlobSound = !isCategory && target.sound && String(target.sound.path || "").indexOf("blob:") === 0;

    if (isBlobSound) {
      applyLocalDelete(target, true);
      closeDeleteConfirmModal();
      showToast("success", "Sound \"" + target.sound.name + "\" dihapus dari sesi ini.");
      return;
    }

    state.isDeleting = true;
    clearDeleteAlert();
    if (dom.deleteConfirmBtn) {
      dom.deleteConfirmBtn.disabled = true;
      dom.deleteConfirmBtn.textContent = "Menghapus...";
    }
    if (dom.deleteCancelBtn) dom.deleteCancelBtn.disabled = true;

    var didPersist = false;
    checkHelperHealth().then(function (alive) {
      if (!alive) {
        didPersist = false;
        return null;
      }
      didPersist = true;
      var endpoint = isCategory ? "/api/delete-category" : "/api/delete-sound";
      var bodyPayload = isCategory
        ? { category: target.category }
        : { path: target.sound.path };

      return window.fetch(LOCAL_HELPER_ORIGIN + endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyPayload)
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (payload) {
          if (!res.ok || !payload.ok) {
            throw new Error(payload.error || "Gagal menghapus dari disk (HTTP " + res.status + ").");
          }
          return payload;
        });
      });
    }).then(function () {
      applyLocalDelete(target, didPersist);
      state.isDeleting = false;
      closeDeleteConfirmModal();
      var itemLabel = isCategory
        ? "Kategori \"" + target.category + "\""
        : "Sound \"" + target.sound.name + "\"";
      if (didPersist) {
        showToast("success", itemLabel + " berhasil dihapus permanen.");
      } else {
        showToast("warning", itemLabel + " dihapus & disimpan di browser (localStorage). Jalankan Start Downloader.bat untuk hapus file di disk.");
      }
    }).catch(function (err) {
      state.isDeleting = false;
      if (dom.deleteConfirmBtn) {
        dom.deleteConfirmBtn.disabled = false;
        dom.deleteConfirmBtn.textContent = isCategory ? "Hapus Kategori" : "Hapus Sound";
      }
      if (dom.deleteCancelBtn) dom.deleteCancelBtn.disabled = false;
      showDeleteAlert(err && err.message ? err.message : "Gagal menghapus item.");
    });
  }

  function showCreateCategoryAlert(message) {
    if (!dom.createCategoryAlert || !dom.createCategoryAlertText) return;
    dom.createCategoryAlertText.textContent = message;
    dom.createCategoryAlert.hidden = false;
  }

  function clearCreateCategoryAlert() {
    if (!dom.createCategoryAlert || !dom.createCategoryAlertText) return;
    dom.createCategoryAlert.hidden = true;
    dom.createCategoryAlertText.textContent = "";
  }

  function openCreateCategoryModal() {
    if (!dom.createCategoryModal) return;
    clearCreateCategoryAlert();
    if (dom.newCategoryInput) dom.newCategoryInput.value = "";
    if (dom.createCatOfflineNote) {
      dom.createCatOfflineNote.hidden = Boolean(state.helperOnline);
    }
    if (dom.createCategorySave) {
      dom.createCategorySave.disabled = false;
      dom.createCategorySave.textContent = "Buat Kategori";
    }
    if (dom.createCategoryCancel) dom.createCategoryCancel.disabled = false;
    dom.createCategoryModal.hidden = false;
    if (dom.newCategoryInput && typeof dom.newCategoryInput.focus === "function") {
      dom.newCategoryInput.focus();
    }
  }

  function closeCreateCategoryModal() {
    if (!dom.createCategoryModal || state.isCreatingCategory) return;
    dom.createCategoryModal.hidden = true;
    clearCreateCategoryAlert();
  }

  function finishCategoryCreate(cleanName, persisted) {
    var lower = cleanName.toLowerCase();
    var already = (state.configuredCategories || []).some(function (c) {
      return String(c || "").toLowerCase() === lower;
    });
    if (!already) {
      state.configuredCategories.push(cleanName);
    }
    state.persistedDeletedCategories = (state.persistedDeletedCategories || []).filter(function (c) {
      return c !== lower;
    });
    if (!persisted) {
      var alreadyAdded = (state.persistedAddedCategories || []).some(function (c) {
        return String(c || "").toLowerCase() === lower;
      });
      if (!alreadyAdded) {
        state.persistedAddedCategories.push(cleanName);
      }
    }
    state.selectedCategory = cleanName;
    saveUiState();
    rebuildQueues();
    renderCategoryChips();
    renderGrid();
    syncQueuePanelUI();
    syncUrlImportBarUI();

    state.isCreatingCategory = false;
    closeCreateCategoryModal();
    if (persisted) {
      showToast("success", "Kategori \"" + cleanName + "\" berhasil dibuat.");
    } else {
      showToast("warning", "Kategori \"" + cleanName + "\" disimpan di browser (localStorage). Jalankan Start Downloader.bat untuk simpan ke disk.");
    }
  }

  function handleCreateCategorySubmit(ev) {
    ev.preventDefault();
    if (state.isCreatingCategory) return;

    var raw = dom.newCategoryInput ? dom.newCategoryInput.value.replace(/\s+/g, " ").trim().slice(0, 40) : "";
    var lower = raw.toLowerCase();
    if (!raw || lower === "semua" || lower === "all" || /[<>:"/\\|?*\x00-\x1F]/.test(raw)) {
      showCreateCategoryAlert("Nama kategori tidak valid atau masih kosong.");
      if (dom.newCategoryInput && typeof dom.newCategoryInput.focus === "function") dom.newCategoryInput.focus();
      return;
    }

    var dupConfigured = (state.configuredCategories || []).some(function (c) {
      return String(c || "").trim().toLowerCase() === lower;
    });
    var dupSound = state.sounds.some(function (s) {
      return String(s.category || "").trim().toLowerCase() === lower;
    });
    if (dupConfigured || dupSound) {
      showCreateCategoryAlert("Kategori \"" + raw + "\" sudah ada.");
      if (dom.newCategoryInput && typeof dom.newCategoryInput.focus === "function") dom.newCategoryInput.focus();
      return;
    }

    clearCreateCategoryAlert();
    state.isCreatingCategory = true;
    if (dom.createCategorySave) {
      dom.createCategorySave.disabled = true;
      dom.createCategorySave.textContent = "Menyimpan...";
    }
    if (dom.createCategoryCancel) dom.createCategoryCancel.disabled = true;

    var didPersist = false;
    var resolvedName = formatCategoryLabel(raw);
    var catType = state.selectedType === "efek" ? "efek" : "sound";

    checkHelperHealth().then(function (alive) {
      if (!alive) {
        didPersist = false;
        return null;
      }
      didPersist = true;
      return window.fetch(LOCAL_HELPER_ORIGIN + "/api/create-category", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: resolvedName, type: catType })
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (payload) {
          if (!res.ok || !payload.ok) {
            throw new Error(payload.error || "Gagal membuat kategori (HTTP " + res.status + ").");
          }
          if (payload.category) resolvedName = payload.category;
          return payload;
        });
      });
    }).then(function () {
      finishCategoryCreate(resolvedName, didPersist);
    }).catch(function (err) {
      state.isCreatingCategory = false;
      if (dom.createCategorySave) {
        dom.createCategorySave.disabled = false;
        dom.createCategorySave.textContent = "Buat Kategori";
      }
      if (dom.createCategoryCancel) dom.createCategoryCancel.disabled = false;
      showCreateCategoryAlert(err && err.message ? err.message : "Gagal membuat kategori baru.");
    });
  }

  function pickUnusedHotkeyFromState() {
    var used = new Set();
    state.sounds.forEach(function (s) {
      var k = String(s.key || "").trim().toUpperCase();
      if (k) used.add(k);
    });
    return HOTKEY_POOL.find(function (key) {
      return !used.has(key);
    }) || "";
  }

  function resolveImportTargetCategory() {
    var needsPicker = state.selectedCategory === "all" || state.desktopLayout !== "single";
    var raw = needsPicker
      ? (dom.urlCategorySelect ? dom.urlCategorySelect.value : "")
      : state.selectedCategory;
    return String(raw || "").trim();
  }

  function handleLocalUploadSubmit() {
    if (state.isUploadingLocal || state.isDownloading) return;

    var files = (state.selectedLocalFiles || []).slice();
    if (files.length === 0) {
      showUrlInlineAlert("Pilih minimal satu file audio lokal terlebih dahulu.");
      if (dom.localFileTrigger && typeof dom.localFileTrigger.focus === "function") {
        dom.localFileTrigger.focus();
      }
      return;
    }

    var targetCategory = resolveImportTargetCategory();
    if (!targetCategory || targetCategory.toLowerCase() === "semua") {
      showUrlInlineAlert("Pilih kategori tujuan terlebih dahulu.");
      return;
    }

    var targetType = dom.urlTypeSelect ? dom.urlTypeSelect.value : "sound";
    var customName = files.length === 1 && dom.urlNameInput ? dom.urlNameInput.value.trim() : "";

    clearUrlInlineAlert();
    state.isUploadingLocal = true;
    state.localUploadProgressText = files.length > 1
      ? "Mengupload (1/" + files.length + ")..."
      : "Mengupload...";
    syncUrlImportBarUI();

    checkHelperHealth().then(function (alive) {
      if (!alive) {
        var addedOffline = [];
        files.forEach(function (file) {
          var blobUrl = URL.createObjectURL(file);
          state.objectUrls.push(blobUrl);
          var displayName = customName || extractDefaultName(file.name);
          var key = pickUnusedHotkeyFromState();
          var item = appendDownloadedSound({
            path: blobUrl,
            type: targetType,
            category: targetCategory,
            key: key
          }, displayName);
          addedOffline.push(item);
        });
        return { persisted: false, added: addedOffline };
      }

      if (!state.helperSupportsUpload) {
        throw new Error("Server helper lokal masih menjalankan versi lama (belum mendukung upload lokal). Hentikan (Ctrl+C) lalu jalankan ulang \"node server.js\" atau \"Start Downloader.bat\", kemudian coba lagi.");
      }

      var uploaded = [];
      var chain = Promise.resolve();
      files.forEach(function (file, idx) {
        chain = chain.then(function () {
          state.localUploadProgressText = files.length > 1
            ? "Mengupload (" + (idx + 1) + "/" + files.length + ")..."
            : "Mengupload...";
          syncUrlImportBarUI();

          var params = new URLSearchParams({
            category: targetCategory,
            type: targetType,
            customName: files.length === 1 ? customName : "",
            fileName: file.name || "sound.mp3"
          });

          return window.fetch(LOCAL_HELPER_ORIGIN + "/api/upload?" + params.toString(), {
            method: "POST",
            headers: {
              "Content-Type": file.type || "application/octet-stream"
            },
            body: file
          }).then(function (res) {
            return res.json().catch(function () { return {}; }).then(function (payload) {
              if (!res.ok || !payload.ok) {
                if (res.status === 405 || res.status === 404) {
                  throw new Error("Server helper lokal masih menjalankan versi lama (belum mendukung upload lokal). Hentikan (Ctrl+C) lalu jalankan ulang \"node server.js\" atau \"Start Downloader.bat\", kemudian coba lagi.");
                }
                throw new Error(payload.error || "Gagal mengupload " + file.name + " (HTTP " + res.status + ").");
              }
              var added = appendDownloadedSound(payload.sound, payload.displayName);
              uploaded.push(added);
            });
          });
        });
      });

      return chain.then(function () {
        return { persisted: true, added: uploaded };
      });
    }).then(function (result) {
      state.selectedLocalFiles = [];
      state.urlDraftName = "";
      if (dom.localFileInput) dom.localFileInput.value = "";
      if (dom.urlNameInput) dom.urlNameInput.value = "";
      clearUrlInlineAlert();

      var addedList = result.added || [];
      if (result.persisted) {
        if (addedList.length === 1) {
          var single = addedList[0];
          showToast("success", "\"" + single.name + "\" berhasil diupload ke kategori " + single.category + (single.key ? " (Tombol " + single.key + ")" : "") + ".");
        } else {
          showToast("success", addedList.length + " file audio berhasil diupload ke kategori " + targetCategory + ".");
        }
      } else {
        var offlineLabel = addedList.length === 1
          ? "\"" + addedList[0].name + "\""
          : addedList.length + " file audio";
        showToast("warning", offlineLabel + " ditambahkan ke kategori " + targetCategory + " untuk sesi ini (helper offline). Jalankan Start Downloader.bat agar tersimpan permanen.");
      }
    }).catch(function (err) {
      showUrlInlineAlert(err && err.message ? err.message : "Terjadi kesalahan saat mengupload file lokal.");
    }).finally(function () {
      state.isUploadingLocal = false;
      state.localUploadProgressText = "";
      syncUrlImportBarUI();
    });
  }

  function handleUrlDownloadSubmit(ev) {
    ev.preventDefault();
    if (state.importMode === "local") {
      handleLocalUploadSubmit();
      return;
    }
    if (state.isDownloading || state.isUploadingLocal) return;

    if (!state.apiKey) {
      showUrlInlineAlert("Masukkan API Key Ryhar terlebih dahulu sebelum mengunduh.");
      openApiKeyModal();
      return;
    }

    var rawUrl = dom.urlInput ? dom.urlInput.value.trim() : "";
    if (!rawUrl) {
      showUrlInlineAlert("Tempel tautan YouTube atau TikTok terlebih dahulu.");
      if (dom.urlInput) dom.urlInput.focus();
      return;
    }

    if (!isValidMediaUrl(rawUrl)) {
      showUrlInlineAlert("URL tidak didukung. Gunakan tautan YouTube (youtube.com / youtu.be) atau TikTok (tiktok.com).");
      if (dom.urlInput) dom.urlInput.focus();
      return;
    }

    var targetCategory = resolveImportTargetCategory();

    if (!targetCategory || targetCategory.toLowerCase() === "semua") {
      showUrlInlineAlert("Pilih kategori tujuan terlebih dahulu.");
      return;
    }

    var targetType = dom.urlTypeSelect ? dom.urlTypeSelect.value : "sound";
    var customName = dom.urlNameInput ? dom.urlNameInput.value.trim() : "";

    clearUrlInlineAlert();
    state.isDownloading = true;
    syncUrlImportBarUI();

    checkHelperHealth().then(function (alive) {
      if (!alive) {
        throw new Error("Helper downloader lokal belum berjalan. Jalankan \"Start Downloader.bat\" (atau `node server.js`) lalu coba lagi.");
      }
      return window.fetch(LOCAL_HELPER_ORIGIN + "/api/download", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-apikey": state.apiKey
        },
        body: JSON.stringify({
          url: rawUrl,
          category: targetCategory,
          type: targetType,
          customName: customName
        })
      });
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (payload) {
        if (!res.ok || !payload.ok) {
          throw new Error(payload.error || "Gagal mengunduh audio (HTTP " + res.status + ").");
        }
        return payload;
      });
    }).then(function (payload) {
      state.urlDraftUrl = "";
      state.urlDraftName = "";
      var added = appendDownloadedSound(payload.sound, payload.displayName);
      if (dom.urlInput) dom.urlInput.value = "";
      if (dom.urlNameInput) dom.urlNameInput.value = "";
      clearUrlInlineAlert();
      showToast("success", "\"" + added.name + "\" masuk ke kategori " + added.category + (added.key ? " (Tombol " + added.key + ")" : "") + ".");
    }).catch(function (err) {
      showUrlInlineAlert(err && err.message ? err.message : "Terjadi kesalahan saat mengunduh URL.");
    }).finally(function () {
      state.isDownloading = false;
      syncUrlImportBarUI();
    });
  }

  // =========================================
  // Local Folder Loader (webkitdirectory)
  // =========================================
  function handleFolderUpload(fileList) {
    var files = Array.prototype.slice.call(fileList || []).filter(function (file) {
      return SUPPORTED_AUDIO_RE.test(file.name);
    });

    if (files.length === 0) {
      showToast("warning", "Tidak ada file audio (.wav, .mp3, .ogg, .m4a) di folder tersebut.");
      return;
    }

    // Fade out current audio cleanly before replacing deck
    fadeStopAll();

    // Revoke previous object URLs to avoid memory leaks
    state.objectUrls.forEach(function (url) {
      URL.revokeObjectURL(url);
    });
    state.objectUrls = [];

    files.sort(function (a, b) {
      var pa = (a.webkitRelativePath || a.name).toLowerCase();
      var pb = (b.webkitRelativePath || b.name).toLowerCase();
      return pa.localeCompare(pb, "id");
    });

    var loadedSounds = [];
    var hotkeyIndex = 0;

    files.forEach(function (file) {
      var rel = (file.webkitRelativePath || file.name).replace(/\\/g, "/");
      var parts = rel.split("/").filter(Boolean);
      var objUrl = URL.createObjectURL(file);
      state.objectUrls.push(objUrl);

      var lowerRel = rel.toLowerCase();
      if (lowerRel.indexOf("/system/audio-test/") !== -1 || lowerRel.indexOf("audio-test/") !== -1) {
        state.testSoundPath = objUrl;
        return;
      }

      // Infer jenis & kategori from folder depth:
      // e.g., root/efek/games/coin-pickup/Coin Pickup.wav
      // or root/Games/Coin Pickup.wav
      var type = "efek";
      var category = "Umum";

      for (var i = 0; i < parts.length - 1; i += 1) {
        var seg = parts[i].toLowerCase();
        if (seg === "efek" || seg === "sfx") {
          type = "efek";
          if (parts[i + 1] && i + 1 < parts.length - 1) {
            category = formatCategoryLabel(parts[i + 1]);
          }
          break;
        }
        if (seg === "sound" || seg === "bgm" || seg === "musik" || seg === "ambience") {
          type = "sound";
          if (parts[i + 1] && i + 1 < parts.length - 1) {
            category = formatCategoryLabel(parts[i + 1]);
          }
          break;
        }
      }

      if (category === "Umum" && parts.length >= 3) {
        category = formatCategoryLabel(parts[parts.length - 3]);
      } else if (category === "Umum" && parts.length === 2) {
        category = formatCategoryLabel(parts[0]);
      }

      var key = hotkeyIndex < HOTKEY_POOL.length ? HOTKEY_POOL[hotkeyIndex] : "";
      hotkeyIndex += 1;

      loadedSounds.push({
        id: "local-" + loadedSounds.length,
        path: objUrl,
        name: extractDefaultName(file.name),
        type: type,
        category: category,
        key: key,
        loop: false,
        folderName: extractFolderName(rel)
      });
    });

    if (loadedSounds.length === 0) {
      showToast("warning", "Folder hanya berisi file system test, tidak ada pad sound yang dimuat.");
      return;
    }

    state.sounds = loadedSounds;
    state.selectedType = "all";
    state.selectedCategory = "all";
    state.searchQuery = "";
    dom.searchInput.value = "";
    dom.searchClearBtn.hidden = true;
    setActiveTypeButton("all");

    saveUiState();
    rebuildQueues();
    updateTypeCounts();
    renderCategoryChips();
    renderGrid();
    syncGlobalStatusUI();
    syncQueuePanelUI();

    showToast("success", loadedSounds.length + " sound dimuat dari folder lokal.");
  }

  function setActiveTypeButton(typeVal) {
    dom.typeButtons.forEach(function (btn) {
      var active = btn.getAttribute("data-type") === typeVal;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  // =========================================
  // Keyboard Shortcuts
  // =========================================
  function normalizeKeyFromEvent(ev) {
    if (ev.code && ev.code.indexOf("Digit") === 0 && ev.code.length === 6) {
      return ev.code.slice(5);
    }
    if (ev.code && ev.code.indexOf("Key") === 0 && ev.code.length === 4) {
      return ev.code.slice(3).toUpperCase();
    }
    if (ev.key && ev.key.length === 1) {
      return ev.key.toUpperCase();
    }
    return "";
  }

  function isTypingTarget(target) {
    if (!target) return false;
    var tag = target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable) {
      return true;
    }
    return Boolean(typeof target.closest === "function" && target.closest(".hw-select"));
  }

  function handleKeyDown(ev) {
    if (dom.createCategoryModal && !dom.createCategoryModal.hidden) {
      if (ev.key === "Escape") {
        ev.preventDefault();
        closeCreateCategoryModal();
      }
      return;
    }

    if (dom.deleteConfirmModal && !dom.deleteConfirmModal.hidden) {
      if (ev.key === "Escape") {
        ev.preventDefault();
        closeDeleteConfirmModal();
      }
      return;
    }

    if (dom.apiKeyModal && !dom.apiKeyModal.hidden) {
      if (ev.key === "Escape") {
        ev.preventDefault();
        closeApiKeyModal(true);
      }
      return;
    }

    if (dom.mixerPanel && !dom.mixerPanel.hidden) {
      if (ev.key === "Escape") {
        ev.preventDefault();
        setMixerOpen(false);
      }
      return;
    }

    if (ev.ctrlKey || ev.altKey || ev.metaKey) return;

    if (isTypingTarget(ev.target)) {
      if (ev.key === "Escape" && ev.target === dom.searchInput) {
        if (dom.searchInput.value) {
          dom.searchInput.value = "";
          state.searchQuery = "";
          dom.searchClearBtn.hidden = true;
          saveUiState();
          renderGrid();
        }
        dom.searchInput.blur();
      }
      return;
    }

    if (ev.code === "Space" || ev.key === " ") {
      ev.preventDefault();
      if (ev.repeat) return;
      handleSpaceAction();
      flashButtonPress(dom.spaceMasterBtn);
      return;
    }

    if (ev.repeat) return;

    var keyChar = normalizeKeyFromEvent(ev);
    if (!keyChar) return;

    var matched = state.sounds.find(function (s) {
      return s.key && s.key.toUpperCase() === keyChar;
    });

    if (matched) {
      ev.preventDefault();
      triggerPad(matched);
      flashButtonPress(padElements.get(matched.id));
    }
  }

  // =========================================
  // Event Wiring & Init
  // =========================================
  function bindEvents() {
    dom.masterVolumeSlider.addEventListener("input", function () {
      var pct = clamp(Number(dom.masterVolumeSlider.value), 0, 100);
      state.masterVolume = pct / 100;
      dom.masterVolumeVal.textContent = pct + "%";
      voices.forEach(applyVoiceVolume);
      syncGlobalStatusUI();
      saveUiState();
    });

    dom.fadeInSlider.addEventListener("input", function () {
      state.fadeInMs = clamp(Number(dom.fadeInSlider.value), 0, 2000);
      dom.fadeInVal.textContent = formatSeconds(state.fadeInMs);
      syncGlobalStatusUI();
      saveUiState();
    });

    dom.fadeOutSlider.addEventListener("input", function () {
      state.fadeOutMs = clamp(Number(dom.fadeOutSlider.value), 100, 3000);
      dom.fadeOutVal.textContent = formatSeconds(state.fadeOutMs);
      syncGlobalStatusUI();
      saveUiState();
    });

    dom.controlsToggle.addEventListener("click", function () {
      setMixerOpen(!state.mixerOpen);
    });

    if (dom.settingsModalClose) {
      dom.settingsModalClose.addEventListener("click", function () {
        setMixerOpen(false);
      });
    }

    if (dom.settingsModalDone) {
      dom.settingsModalDone.addEventListener("click", function () {
        setMixerOpen(false);
      });
    }

    if (dom.mixerPanel) {
      dom.mixerPanel.addEventListener("click", function (ev) {
        if (ev && ev.target === dom.mixerPanel) {
          setMixerOpen(false);
        }
      });
    }

    if (dom.resetMixerBtn) {
      dom.resetMixerBtn.addEventListener("click", resetMixerToDefaults);
    }

    (dom.layoutButtons || []).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var layout = btn.getAttribute("data-layout") || "single";
        setDesktopLayout(layout);
      });
    });

    if (dom.proModeBtn) {
      dom.proModeBtn.addEventListener("click", function () {
        setProMode(!state.proMode);
      });
    }

    if (dom.proSettingsBtn) {
      dom.proSettingsBtn.addEventListener("click", function () {
        setMixerOpen(true);
      });
    }

    if (dom.proExitBtn) {
      dom.proExitBtn.addEventListener("click", function () {
        setProMode(false);
      });
    }

    if (dom.urlBarVisibilityBtn) {
      dom.urlBarVisibilityBtn.addEventListener("click", function () {
        setUrlBarVisible(!state.showUrlBar);
      });
    }

    if (dom.wakeLockBtn) {
      dom.wakeLockBtn.addEventListener("click", function () {
        hasUserGesture = true;
        setKeepScreenAwake(!state.keepScreenAwake);
      });
    }

    if (dom.bgModeBtn) {
      dom.bgModeBtn.addEventListener("click", function () {
        hasUserGesture = true;
        setBackgroundMode(!state.backgroundMode);
      });
    }

    if (dom.pwaInstallBtn) {
      dom.pwaInstallBtn.addEventListener("click", function () {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        if (deferredInstallPrompt.userChoice && typeof deferredInstallPrompt.userChoice.then === "function") {
          deferredInstallPrompt.userChoice.then(function () {
            deferredInstallPrompt = null;
            if (dom.pwaInstallRow) dom.pwaInstallRow.hidden = true;
          }).catch(function () {});
        }
      });
    }

    if (dom.settingsApiKeyBtn) {
      dom.settingsApiKeyBtn.addEventListener("click", function () {
        setMixerOpen(false);
        openApiKeyModal();
      });
    }

    if (dom.resetUiStateBtn) {
      dom.resetUiStateBtn.addEventListener("click", resetAllUiSettings);
    }

    dom.typeButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var val = btn.getAttribute("data-type") || "all";
        state.selectedType = val;
        setActiveTypeButton(val);
        renderCategoryChips();
        saveUiState();
        renderGrid();
      });
    });

    dom.searchInput.addEventListener("input", function () {
      state.searchQuery = dom.searchInput.value;
      dom.searchClearBtn.hidden = !state.searchQuery;
      saveUiState();
      renderGrid();
    });

    dom.searchClearBtn.addEventListener("click", function () {
      dom.searchInput.value = "";
      state.searchQuery = "";
      dom.searchClearBtn.hidden = true;
      saveUiState();
      renderGrid();
      dom.searchInput.focus();
    });

    dom.resetFilterBtn.addEventListener("click", function () {
      state.selectedType = "all";
      state.selectedCategory = "all";
      state.searchQuery = "";
      dom.searchInput.value = "";
      dom.searchClearBtn.hidden = true;
      setActiveTypeButton("all");
      saveUiState();
      renderCategoryChips();
      renderGrid();
    });

    dom.spaceMasterBtn.addEventListener("click", function () {
      handleSpaceAction();
      flashButtonPress(dom.spaceMasterBtn);
    });

    dom.loadFolderBtn.addEventListener("click", function () {
      dom.folderInput.value = "";
      dom.folderInput.click();
    });

    dom.folderInput.addEventListener("change", function () {
      if (dom.folderInput.files && dom.folderInput.files.length > 0) {
        handleFolderUpload(dom.folderInput.files);
      }
    });

    dom.queuePlayBtn.addEventListener("click", function () {
      var viewKey = getViewQueueKey();
      if (state.queueActive && state.queueKey === viewKey) {
        fadeStopAll();
      } else {
        var ids = getQueueIds(viewKey);
        if (ids.length > 0) {
          var first = getSoundById(ids[0]);
          if (first) playQueueSound(first, viewKey);
        }
      }
    });

    dom.queuePrevBtn.addEventListener("click", function () {
      var viewKey = getViewQueueKey();
      var ids = getQueueIds(viewKey);
      if (ids.length === 0) return;
      var curId = state.queueActive && state.queueKey === viewKey ? state.queueCurrentId : ids[0];
      var target = getPrevQueueSound(viewKey, curId);
      if (target) playQueueSound(target, viewKey);
    });

    dom.queueNextBtn.addEventListener("click", function () {
      var viewKey = getViewQueueKey();
      var ids = getQueueIds(viewKey);
      if (ids.length === 0) return;
      var curId = state.queueActive && state.queueKey === viewKey ? state.queueCurrentId : ids[0];
      var target = getNextQueueSound(viewKey, curId) || getSoundById(ids[0]);
      if (target) playQueueSound(target, viewKey);
    });

    dom.queueLoopBtn.addEventListener("click", function () {
      state.queueLoop = !state.queueLoop;
      voices.forEach(function (v) {
        if (v.isQueueVoice) {
          v.preloadedAudio = null;
          v.preloadedForSoundId = null;
        }
      });
      saveUiState();
      syncQueuePanelUI();
    });

    if (dom.queueViewBtn) {
      dom.queueViewBtn.addEventListener("click", function () {
        var viewKey = getViewQueueKey();
        var curMode = getViewMode(viewKey);
        state.viewModes[viewKey] = curMode === "queue" ? "grid" : "queue";
        saveUiState();
        renderGrid();
      });
    }

    dom.queueOpenBtn.addEventListener("click", function () {
      if (!state.queueKey) return;
      state.selectedType = "all";
      setActiveTypeButton("all");
      state.selectedCategory = state.queueKey === ALL_QUEUE_KEY ? "all" : (state.queueLabels[state.queueKey] || "all");
      saveUiState();
      renderCategoryChips();
      renderGrid();
    });

    if (dom.urlImportForm) {
      dom.urlImportForm.addEventListener("submit", handleUrlDownloadSubmit);
    }

    (dom.importModeButtons || []).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var mode = btn.getAttribute("data-import-mode") || "url";
        setImportMode(mode);
      });
    });

    if (dom.localFileTrigger && dom.localFileInput) {
      dom.localFileTrigger.addEventListener("click", function () {
        dom.localFileInput.value = "";
        dom.localFileInput.click();
      });
    }

    if (dom.localFileInput) {
      dom.localFileInput.addEventListener("change", function () {
        if (dom.localFileInput.files && dom.localFileInput.files.length > 0) {
          handleLocalFilesSelected(dom.localFileInput.files);
        }
      });
    }

    if (dom.localFileClear) {
      dom.localFileClear.addEventListener("click", function (ev) {
        ev.stopPropagation();
        clearSelectedLocalFiles();
        clearUrlInlineAlert();
      });
    }

    if (dom.localFileDropzone) {
      dom.localFileDropzone.addEventListener("dragenter", function (ev) {
        ev.preventDefault();
        dom.localFileDropzone.classList.add("is-dragover");
      });
      dom.localFileDropzone.addEventListener("dragover", function (ev) {
        ev.preventDefault();
        dom.localFileDropzone.classList.add("is-dragover");
      });
      dom.localFileDropzone.addEventListener("dragleave", function (ev) {
        if (!ev.relatedTarget || !dom.localFileDropzone.contains(ev.relatedTarget)) {
          dom.localFileDropzone.classList.remove("is-dragover");
        }
      });
      dom.localFileDropzone.addEventListener("drop", function (ev) {
        ev.preventDefault();
        dom.localFileDropzone.classList.remove("is-dragover");
        if (ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files.length > 0) {
          handleLocalFilesSelected(ev.dataTransfer.files);
        }
      });
    }

    if (dom.urlImportToggle && dom.urlImportBar) {
      dom.urlImportToggle.addEventListener("click", function () {
        setUrlImportBarOpen(!dom.urlImportBar.classList.contains("is-open"));
      });
    }

    if (dom.urlInput) {
      dom.urlInput.addEventListener("input", function () {
        state.urlDraftUrl = dom.urlInput.value;
        saveUiState();
        if (dom.urlInlineAlert && !dom.urlInlineAlert.hidden) clearUrlInlineAlert();
      });
    }

    if (dom.urlNameInput) {
      dom.urlNameInput.addEventListener("input", function () {
        state.urlDraftName = dom.urlNameInput.value;
        saveUiState();
      });
    }

    if (dom.urlCategorySelect) {
      dom.urlCategorySelect.addEventListener("change", function () {
        state.urlTargetCategory = dom.urlCategorySelect.value || "";
        saveUiState();
        syncUrlImportBarUI();
      });
    }

    if (dom.urlTypeSelect) {
      dom.urlTypeSelect.addEventListener("change", function () {
        state.urlTargetType = dom.urlTypeSelect.value === "efek" ? "efek" : "sound";
        saveUiState();
        syncUrlImportBarUI();
      });
    }

    if (dom.categoryMobileSelect) {
      dom.categoryMobileSelect.addEventListener("change", function () {
        state.selectedCategory = dom.categoryMobileSelect.value || "all";
        saveUiState();
        renderCategoryChips();
        renderGrid();
      });
    }

    setupHardwareSelectEvents(dom.categoryMobileField, dom.categoryMobileTrigger, dom.categoryMobileMenu);
    setupHardwareSelectEvents(dom.urlCategoryField, dom.urlCategoryTrigger, dom.urlCategoryMenu);
    setupHardwareSelectEvents(dom.urlTypeField, dom.urlTypeTrigger, dom.urlTypeMenu);

    document.addEventListener("click", function (ev) {
      if (ev && ev.target && typeof ev.target.closest === "function" && ev.target.closest(".hw-select")) {
        return;
      }
      closeAllHardwareSelects(null);
    });

    if (dom.queueModeBtn) {
      dom.queueModeBtn.addEventListener("click", function () {
        setQueueModeEnabled(!state.queueModeEnabled);
      });
    }

    if (dom.apiKeyOpenBtn) {
      dom.apiKeyOpenBtn.addEventListener("click", openApiKeyModal);
    }

    if (dom.apiKeyForm) {
      dom.apiKeyForm.addEventListener("submit", handleApiKeySubmit);
    }

    if (dom.apiKeyInput) {
      dom.apiKeyInput.addEventListener("input", function () {
        clearApiKeyInlineAlert();
      });
    }

    if (dom.apiKeyModalClose) {
      dom.apiKeyModalClose.addEventListener("click", function () {
        closeApiKeyModal(true);
      });
    }

    if (dom.apiKeySkipBtn) {
      dom.apiKeySkipBtn.addEventListener("click", function () {
        closeApiKeyModal(true);
      });
    }

    if (dom.apiKeyClearBtn) {
      dom.apiKeyClearBtn.addEventListener("click", handleApiKeyClear);
    }

    if (dom.apiKeyToggleVis && dom.apiKeyInput) {
      dom.apiKeyToggleVis.addEventListener("click", function () {
        dom.apiKeyInput.type = dom.apiKeyInput.type === "password" ? "text" : "password";
      });
    }

    if (dom.apiKeyModal) {
      dom.apiKeyModal.addEventListener("click", function (ev) {
        if (ev && ev.target === dom.apiKeyModal) {
          closeApiKeyModal(true);
        }
      });
    }

    if (dom.deleteCategoryBtn) {
      dom.deleteCategoryBtn.addEventListener("click", function () {
        if (state.selectedCategory && state.selectedCategory !== "all") {
          openDeleteConfirmModal({ kind: "category", category: state.selectedCategory });
        }
      });
    }

    if (dom.deleteModalClose) {
      dom.deleteModalClose.addEventListener("click", closeDeleteConfirmModal);
    }

    if (dom.deleteCancelBtn) {
      dom.deleteCancelBtn.addEventListener("click", closeDeleteConfirmModal);
    }

    if (dom.deleteConfirmBtn) {
      dom.deleteConfirmBtn.addEventListener("click", executeConfirmedDelete);
    }

    if (dom.deleteConfirmModal) {
      dom.deleteConfirmModal.addEventListener("click", function (ev) {
        if (ev && ev.target === dom.deleteConfirmModal) {
          closeDeleteConfirmModal();
        }
      });
    }

    if (dom.addCategoryBtn) {
      dom.addCategoryBtn.addEventListener("click", openCreateCategoryModal);
    }

    if (dom.splitAddCategoryBtn) {
      dom.splitAddCategoryBtn.addEventListener("click", openCreateCategoryModal);
    }

    if (dom.createCategoryForm) {
      dom.createCategoryForm.addEventListener("submit", handleCreateCategorySubmit);
    }

    if (dom.newCategoryInput) {
      dom.newCategoryInput.addEventListener("input", function () {
        clearCreateCategoryAlert();
      });
    }

    if (dom.createCategoryClose) {
      dom.createCategoryClose.addEventListener("click", closeCreateCategoryModal);
    }

    if (dom.createCategoryCancel) {
      dom.createCategoryCancel.addEventListener("click", closeCreateCategoryModal);
    }

    if (dom.createCategoryModal) {
      dom.createCategoryModal.addEventListener("click", function (ev) {
        if (ev && ev.target === dom.createCategoryModal) {
          closeCreateCategoryModal();
        }
      });
    }

    if (dom.mobileToolsToggle && dom.appShell) {
      dom.mobileToolsToggle.addEventListener("click", function () {
        setMobileToolsOpen(!dom.appShell.classList.contains("is-mobile-tools-open"));
      });
    }

    function markUserInteraction() {
      hasUserGesture = true;
      unlockAudioDecks();
      if (state.keepScreenAwake && (!wakeLockSentinel || wakeLockSentinel.released)) {
        requestWakeLock();
      }
      if (state.backgroundMode && !keepAlivePlaying && voices.size === 0 && !isIOSDevice) {
        startBackgroundKeepAlive();
      }
    }

    document.addEventListener("pointerdown", markUserInteraction, { passive: true });
    document.addEventListener("keydown", markUserInteraction, { passive: true });
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        Array.from(voices.values()).forEach(function (v) {
          if (v.state === "fading-out" || v.isSuperseded || v.isLoopHandover) {
            destroyVoice(v);
          }
        });
        voices.forEach(function (v) {
          releasePreloadedDeck(v);
          if (v.state === "fading-in") {
            v.currentGain = 1;
            v.state = "playing";
            applyVoiceVolume(v);
          }
          if (v.audio && v.state !== "fading-out") {
            v.audio.loop = Boolean(v.loop);
          }
        });
        ensureLoopRunning();
      } else {
        voices.forEach(function (v) {
          if (v.audio) {
            v.audio.loop = false;
          }
        });
        ensureLoopRunning();
        if (voices.size > 0) {
          tickVoices(performance.now());
        }
        syncGlobalStatusUI();
        syncQueuePanelUI();
        if (state.keepScreenAwake) {
          requestWakeLock();
        }
      }
    });

    if (typeof window.addEventListener === "function") {
      window.addEventListener("beforeinstallprompt", function (ev) {
        ev.preventDefault();
        deferredInstallPrompt = ev;
        if (dom.pwaInstallRow) {
          dom.pwaInstallRow.hidden = false;
        }
      });

      window.addEventListener("appinstalled", function () {
        deferredInstallPrompt = null;
        if (dom.pwaInstallRow) {
          dom.pwaInstallRow.hidden = true;
        }
        showToast("success", "Soundboard Operator terinstall sebagai aplikasi terpisah.");
      });

      window.addEventListener("beforeunload", function (ev) {
        saveUiState();
        if (state.backgroundMode && (voices.size > 0 || state.queueActive)) {
          ev.preventDefault();
          ev.returnValue = "";
        }
      });
    }
  }

  function init() {
    hydrateStateFromStorage();
    state.sounds = applyPersistedLibraryOverrides(normalizeSoundEntries(rawConfig.sounds));
    state.apiKey = readStorage(STORAGE_API_KEY).trim();
    rebuildQueues();

    var volPct = Math.round(state.masterVolume * 100);
    dom.masterVolumeSlider.value = String(volPct);
    dom.masterVolumeVal.textContent = volPct + "%";

    dom.fadeInSlider.value = String(state.fadeInMs);
    dom.fadeInVal.textContent = formatSeconds(state.fadeInMs);

    dom.fadeOutSlider.value = String(state.fadeOutMs);
    dom.fadeOutVal.textContent = formatSeconds(state.fadeOutMs);

    if (dom.searchInput) {
      dom.searchInput.value = state.searchQuery;
    }
    if (dom.searchClearBtn) {
      dom.searchClearBtn.hidden = !state.searchQuery;
    }
    if (dom.urlInput) {
      dom.urlInput.value = state.urlDraftUrl;
    }
    if (dom.urlNameInput) {
      dom.urlNameInput.value = state.urlDraftName;
    }
    if (dom.urlTypeSelect) {
      dom.urlTypeSelect.value = state.urlTargetType;
    }

    setMixerOpen(false);
    setMobileToolsOpen(state.mobileToolsOpen, true);
    setUrlImportBarOpen(state.urlImportOpen, true);
    setUrlBarVisible(state.showUrlBar, true);
    setProMode(state.proMode, true);
    initMediaSession();
    setKeepScreenAwake(state.keepScreenAwake, true);
    setBackgroundMode(state.backgroundMode, true);

    setActiveTypeButton(state.selectedType);
    updateTypeCounts();
    renderCategoryChips();
    syncQueueModeToggleUI();
    syncApiKeyUI();
    setDesktopLayout(state.desktopLayout, true);
    setImportMode(state.importMode, true);
    syncGlobalStatusUI();
    syncQueuePanelUI();
    syncUrlImportBarUI();
    bindEvents();
    checkHelperHealth();

    if (
      window.location &&
      /^https?:$/i.test(window.location.protocol) &&
      typeof navigator !== "undefined" &&
      navigator.serviceWorker &&
      typeof navigator.serviceWorker.register === "function"
    ) {
      navigator.serviceWorker.register("./sw.js").catch(function () {});
    }

    if (!state.apiKey && !readStorage(STORAGE_API_PROMPTED) && dom.apiKeyModal) {
      openApiKeyModal();
    }
  }

  init();
})();

