/* ==========================================================================
   Atatürk İlkeleri ve İnkılap Tarihi I — Final Çalışma Uygulaması
   ========================================================================== */
(function () {
  'use strict';

  const DATA = window.TARIH_DATA;
  if (!DATA || !Array.isArray(DATA.units)) {
    document.body.innerHTML = '<div style="padding:32px;font-family:sans-serif">Soru verisi yüklenemedi. Lütfen <code>questions-data.js</code> dosyasının aynı klasörde olduğundan emin olun.</div>';
    return;
  }

  const STORAGE_KEY_PROGRESS = 'tarih_final_progress_v1';
  const STORAGE_KEY_BOOKMARKS = 'tarih_final_bookmarks_v1';
  const STORAGE_KEY_THEME = 'tarih_final_theme';
  const LETTERS = ['A', 'B', 'C', 'D', 'E'];

  const ALL_QUESTIONS = [];
  const QUESTION_BY_ID = new Map();
  const UNIT_BY_NUM = new Map();

  DATA.units.forEach(function (u) {
    UNIT_BY_NUM.set(u.unitNumber, u);
    u.questions.forEach(function (q) {
      ALL_QUESTIONS.push(q);
      QUESTION_BY_ID.set(q.id, q);
    });
  });

  // Kalıcı durum (localStorage)
  // progress[qid] = { status: 'correct' | 'wrong', attempts: number, lastSeen: number }
  let progress = loadJson(STORAGE_KEY_PROGRESS, {});
  let bookmarks = new Set(loadJson(STORAGE_KEY_BOOKMARKS, []));
  let customSelectedUnits = new Set([8, 9, 10, 11, 12, 13, 14]);

  // Aktif oturum durumu
  let session = null;
  let toastTimer = null;

  // DOM referansları
  const els = {
    viewHome: document.getElementById('view-home'),
    viewQuiz: document.getElementById('view-quiz'),
    viewResults: document.getElementById('view-results'),

    btnHomeBrand: document.getElementById('btn-home-brand'),
    btnTopWrong: document.getElementById('btn-top-wrong'),
    topWrongCount: document.getElementById('top-wrong-count'),
    topProgressText: document.getElementById('top-progress-text'),
    btnThemeToggle: document.getElementById('btn-theme-toggle'),
    themeLabel: document.getElementById('theme-label'),
    metaThemeColor: document.getElementById('meta-theme-color'),

    statSolved: document.getElementById('stat-solved'),
    statCorrect: document.getElementById('stat-correct'),
    statWrong: document.getElementById('stat-wrong'),
    statAccuracy: document.getElementById('stat-accuracy'),
    statRatio: document.getElementById('stat-ratio'),
    masterBarOk: document.getElementById('master-bar-ok'),
    masterBarErr: document.getElementById('master-bar-err'),
    btnHomeWrong: document.getElementById('btn-home-wrong'),
    homeWrongCount: document.getElementById('home-wrong-count'),
    btnHomeBookmarks: document.getElementById('btn-home-bookmarks'),
    homeBookmarkCount: document.getElementById('home-bookmark-count'),
    btnResetProgress: document.getElementById('btn-reset-progress'),

    filterDifficulty: document.getElementById('filter-difficulty'),
    optShuffleOptions: document.getElementById('opt-shuffle-options'),
    optShuffleQuestions: document.getElementById('opt-shuffle-questions'),
    optOnlyUnsolved: document.getElementById('opt-only-unsolved'),

    btnToggleMixer: document.getElementById('btn-toggle-mixer'),
    customMixerBody: document.getElementById('custom-mixer-body'),
    mixerChips: document.getElementById('mixer-chips'),
    mixerLimit: document.getElementById('mixer-limit'),
    btnStartCustomMix: document.getElementById('btn-start-custom-mix'),
    mixerSelectFinal: document.getElementById('mixer-select-final'),
    mixerSelectEk: document.getElementById('mixer-select-ek'),
    mixerSelectAll: document.getElementById('mixer-select-all'),
    mixerClear: document.getElementById('mixer-clear'),

    gridFinalUnits: document.getElementById('grid-final-units'),
    gridEkUnits: document.getElementById('grid-ek-units'),

    btnQuizBack: document.getElementById('btn-quiz-back'),
    quizSessionTitle: document.getElementById('quiz-session-title'),
    quizLiveOk: document.getElementById('quiz-live-ok'),
    quizLiveErr: document.getElementById('quiz-live-err'),
    btnOpenMap: document.getElementById('btn-open-map'),
    btnOpenMapBottom: document.getElementById('btn-open-map-bottom'),
    quizCounterTop: document.getElementById('quiz-counter-top'),
    quizCounterBottom: document.getElementById('quiz-counter-bottom'),
    quizProgressBar: document.getElementById('quiz-progress-bar'),

    qUnitBadge: document.getElementById('q-unit-badge'),
    qDiffBadge: document.getElementById('q-diff-badge'),
    qBookBadge: document.getElementById('q-book-badge'),
    qPageRef: document.getElementById('q-page-ref'),
    btnBookmark: document.getElementById('btn-bookmark'),
    qSubtopic: document.getElementById('q-subtopic'),
    qStem: document.getElementById('q-stem'),
    optionsList: document.getElementById('options-list'),

    explanationPanel: document.getElementById('explanation-panel'),
    expVerdictBanner: document.getElementById('exp-verdict-banner'),
    expWrongBox: document.getElementById('exp-wrong-box'),
    expWrongTitle: document.getElementById('exp-wrong-title'),
    expWrongText: document.getElementById('exp-wrong-text'),
    expCorrectTitle: document.getElementById('exp-correct-title'),
    expPageTag: document.getElementById('exp-page-tag'),
    expCorrectText: document.getElementById('exp-correct-text'),
    expTipText: document.getElementById('exp-tip-text'),
    expAllDetails: document.getElementById('exp-all-details'),
    expAllList: document.getElementById('exp-all-list'),

    btnPrevQ: document.getElementById('btn-prev-q'),
    btnNextQ: document.getElementById('btn-next-q'),

    resCircle: document.getElementById('res-circle'),
    resPct: document.getElementById('res-pct'),
    resTitle: document.getElementById('res-title'),
    resSubtitle: document.getElementById('res-subtitle'),
    resOk: document.getElementById('res-ok'),
    resErr: document.getElementById('res-err'),
    resEmpty: document.getElementById('res-empty'),
    btnRetrySessionWrong: document.getElementById('btn-retry-session-wrong'),
    btnReplayMode: document.getElementById('btn-replay-mode'),
    btnResultsHome: document.getElementById('btn-results-home'),
    resUnitBreakdownCard: document.getElementById('res-unit-breakdown-card'),
    resUnitBreakdown: document.getElementById('res-unit-breakdown'),
    resMistakesCard: document.getElementById('res-mistakes-card'),
    resMistakesList: document.getElementById('res-mistakes-list'),

    navModal: document.getElementById('nav-modal'),
    btnCloseMap: document.getElementById('btn-close-map'),
    navGrid: document.getElementById('nav-grid'),
    btnFinishFromMap: document.getElementById('btn-finish-from-map'),
    toast: document.getElementById('toast')
  };

  /* ========================================================================
     Yardımcılar
     ======================================================================== */
  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY_PROGRESS, JSON.stringify(progress));
    } catch (e) {}
  }

  function saveBookmarks() {
    try {
      localStorage.setItem(STORAGE_KEY_BOOKMARKS, JSON.stringify(Array.from(bookmarks)));
    } catch (e) {}
  }

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.hidden = true;
    }, 2600);
  }

  function diffLabel(diff) {
    if (diff === 'temel') return 'Temel';
    if (diff === 'zor') return 'Zor';
    return 'Orta';
  }

  function shouldKeepOptionOrder(options) {
    // "Yalnız I / I ve II / I, II ve III" veya "Hepsi / Hiçbiri / Yukarıdakilerin" şıklarını sırasıyla tut
    const romanChoice = options.filter(function (o) {
      return /^(Yalnız\s+[IV]+|[IV]+(\s*,\s*[IV]+)*\s+ve\s+[IV]+)$/i.test(o.trim());
    }).length >= 3;
    if (romanChoice) return true;
    return options.some(function (o) {
      return /^(hepsi|hiçbiri|yukarıdakilerin|tümü|a ve b)/i.test(o.trim());
    });
  }

  function formatQuestionStem(text) {
    // I. ... II. ... III. ... içeren öncüllü soruları okunaklı blok haline getir
    if (/\bI\.\s/.test(text) && /\bII\.\s/.test(text)) {
      const firstIdx = text.search(/\bI\.\s/);
      const intro = text.slice(0, firstIdx).trim();
      const rest = text.slice(firstIdx);
      // Son soruyu ayır (genellikle "Yukarıdaki...", "Buna göre...", "Bu..." veya "?" ile biten kısım)
      const premiseRegex = /(I{1,3}|IV)\.\s[^]+?(?=(?:\s+(?:II|III|IV)\.\s)|(?:\s+(?:Yukarıda|Buna göre|Verilen|Bu\s|Hangileri|Aşağıdaki|İfadelerinden|Öncüllerinden))|$)/g;
      const premises = [];
      let lastEnd = 0;
      let m;
      while ((m = premiseRegex.exec(rest)) !== null) {
        premises.push(m[0].trim());
        lastEnd = m.index + m[0].length;
      }
      const outro = rest.slice(lastEnd).trim();
      if (premises.length >= 2) {
        let html = '';
        if (intro) html += '<div>' + escapeHtml(intro) + '</div>';
        html += '<div class="q-stem-premises">' + premises.map(function (p) {
          return '<div>' + escapeHtml(p) + '</div>';
        }).join('') + '</div>';
        if (outro) html += '<div>' + escapeHtml(outro) + '</div>';
        return html;
      }
    }
    return escapeHtml(text).replace(/\n/g, '<br />');
  }

  /* ========================================================================
     Tema Yönetimi (Light / Dark)
     ======================================================================== */
  function syncThemeUI() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    els.themeLabel.textContent = current === 'dark' ? 'Açık Mod' : 'Koyu Mod';
    els.btnThemeToggle.setAttribute('aria-label', current === 'dark' ? 'Açık temaya geç' : 'Koyu temaya geç');
    if (els.metaThemeColor) {
      els.metaThemeColor.setAttribute('content', current === 'dark' ? '#0F141E' : '#F7F8FA');
    }
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem(STORAGE_KEY_THEME, next);
    } catch (e) {}
    syncThemeUI();
  }

  /* ========================================================================
     Görünüm Geçişleri
     ======================================================================== */
  function showView(viewName) {
    els.viewHome.hidden = viewName !== 'home';
    els.viewQuiz.hidden = viewName !== 'quiz';
    els.viewResults.hidden = viewName !== 'results';
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (viewName === 'home') {
      renderHomeStats();
      renderUnitGrids();
      updateMixerSummary();
    }
  }

  /* ========================================================================
     Ana Sayfa Render
     ======================================================================== */
  function getWrongQuestionIds() {
    return Object.keys(progress).filter(function (qid) {
      return progress[qid] && progress[qid].status === 'wrong' && QUESTION_BY_ID.has(qid);
    });
  }

  function renderHomeStats() {
    const total = ALL_QUESTIONS.length;
    let correct = 0;
    let wrong = 0;

    ALL_QUESTIONS.forEach(function (q) {
      const p = progress[q.id];
      if (!p) return;
      if (p.status === 'correct') correct++;
      else if (p.status === 'wrong') wrong++;
    });

    const solved = correct + wrong;
    const acc = solved > 0 ? Math.round((correct / solved) * 100) : 0;

    els.statSolved.textContent = solved;
    els.statCorrect.textContent = correct;
    els.statWrong.textContent = wrong;
    els.statAccuracy.textContent = '%' + acc;
    els.statRatio.textContent = solved + ' / ' + total + ' soru';
    els.topProgressText.textContent = solved + ' / ' + total;

    els.masterBarOk.style.width = ((correct / total) * 100).toFixed(2) + '%';
    els.masterBarErr.style.width = ((wrong / total) * 100).toFixed(2) + '%';

    const wrongIds = getWrongQuestionIds();
    els.homeWrongCount.textContent = wrongIds.length;
    els.topWrongCount.textContent = wrongIds.length;
    els.btnHomeWrong.disabled = wrongIds.length === 0;
    els.btnTopWrong.hidden = wrongIds.length === 0;

    const bmCount = Array.from(bookmarks).filter(function (id) { return QUESTION_BY_ID.has(id); }).length;
    els.homeBookmarkCount.textContent = bmCount;
    els.btnHomeBookmarks.disabled = bmCount === 0;
  }

  function createUnitCardHtml(u) {
    let ok = 0;
    let err = 0;
    let bookCnt = 0;
    u.questions.forEach(function (q) {
      if (q.isBookQuestion) bookCnt++;
      const p = progress[q.id];
      if (p && p.status === 'correct') ok++;
      else if (p && p.status === 'wrong') err++;
    });
    const total = u.questions.length;
    const solved = ok + err;
    const okPct = ((ok / total) * 100).toFixed(1);
    const errPct = ((err / total) * 100).toFixed(1);
    const scopeCls = u.scope === 'final' ? 'unit-card-final' : 'unit-card-ek';

    return (
      '<article class="unit-card ' + scopeCls + '">' +
        '<div class="unit-card-head">' +
          '<span class="unit-num">Ünite ' + u.unitNumber + '</span>' +
          '<span class="unit-meta-counts">' + total + ' soru · ' + bookCnt + ' kitap sorusu</span>' +
        '</div>' +
        '<h3 class="unit-title">' + escapeHtml(u.title) + '</h3>' +
        '<p class="unit-summary">' + escapeHtml(u.summary) + '</p>' +
        '<div class="unit-progress">' +
          '<div class="unit-progress-text">' +
            '<span>' + solved + ' / ' + total + ' çözüldü</span>' +
            '<span>' + (solved > 0 ? ('✓ ' + ok + '  ✗ ' + err) : 'Henüz başlanmadı') + '</span>' +
          '</div>' +
          '<div class="progress-track" aria-hidden="true">' +
            '<div class="progress-fill-ok" style="width:' + okPct + '%"></div>' +
            '<div class="progress-fill-err" style="width:' + errPct + '%"></div>' +
          '</div>' +
        '</div>' +
        '<div class="unit-actions">' +
          '<button type="button" class="btn-primary" data-unit-start="' + u.unitNumber + '">Üniteyi Çöz</button>' +
          (err > 0
            ? '<button type="button" class="btn-subtle btn-danger-subtle" data-unit-wrong="' + u.unitNumber + '">Yanlışlar (' + err + ')</button>'
            : '') +
        '</div>' +
      '</article>'
    );
  }

  function renderUnitGrids() {
    const finalUnits = DATA.units.filter(function (u) { return u.scope === 'final'; });
    const ekUnits = DATA.units.filter(function (u) { return u.scope === 'ek'; });

    els.gridFinalUnits.innerHTML = finalUnits.map(createUnitCardHtml).join('');
    els.gridEkUnits.innerHTML = ekUnits.map(createUnitCardHtml).join('');
  }

  function renderMixerChips() {
    els.mixerChips.innerHTML = DATA.units.map(function (u) {
      const isSel = customSelectedUnits.has(u.unitNumber);
      return (
        '<button type="button" class="unit-chip' + (isSel ? ' selected' : '') + '" data-mix-unit="' + u.unitNumber + '">' +
          'Ü' + u.unitNumber + ': ' + escapeHtml(u.shortTitle) + ' (' + u.questions.length + ')' +
        '</button>'
      );
    }).join('');
    updateMixerSummary();
  }

  function getFilteredPool(questions) {
    const diff = els.filterDifficulty.value;
    const onlyUnsolved = els.optOnlyUnsolved.checked;
    return questions.filter(function (q) {
      if (diff !== 'all' && q.difficulty !== diff) return false;
      if (onlyUnsolved && progress[q.id] && progress[q.id].status === 'correct') return false;
      return true;
    });
  }

  function updateMixerSummary() {
    const rawPool = ALL_QUESTIONS.filter(function (q) {
      return customSelectedUnits.has(q.unit);
    });
    const filtered = getFilteredPool(rawPool);
    const lim = parseInt(els.mixerLimit.value, 10) || 0;
    const finalCount = lim > 0 ? Math.min(lim, filtered.length) : filtered.length;
    els.btnStartCustomMix.disabled = finalCount === 0;
    els.btnStartCustomMix.textContent = 'Seçilenlerle Karma Başlat (' + finalCount + ' soru)';
  }

  /* ========================================================================
     Oturum Başlatma
     ======================================================================== */
  function buildSessionItems(questions, shuffleOptionsFlag) {
    return questions.map(function (q) {
      let perm = [0, 1, 2, 3, 4];
      if (shuffleOptionsFlag && !shouldKeepOptionOrder(q.options)) {
        perm = shuffleArray(perm);
      }
      return {
        q: q,
        perm: perm, // displayIdx -> origIdx
        displayCorrectIndex: perm.indexOf(q.correctIndex),
        chosenDisplayIndex: null
      };
    });
  }

  function startSession(opts) {
    // opts: { title, questions, shuffleQuestions, limit, replaySpec }
    let pool = opts.questions.slice();
    if (opts.applyFilters !== false) {
      pool = getFilteredPool(pool);
    }

    if (pool.length === 0) {
      showToast('Seçtiğin filtrelerle eşleşen soru kalmadı. Filtreleri gevşetebilirsin.');
      return;
    }

    if (opts.shuffleQuestions) {
      pool = shuffleArray(pool);
    }

    if (opts.limit && opts.limit > 0 && pool.length > opts.limit) {
      pool = pool.slice(0, opts.limit);
    }

    const items = buildSessionItems(pool, els.optShuffleOptions.checked);

    session = {
      title: opts.title,
      items: items,
      currentIndex: 0,
      replaySpec: opts.replaySpec || null
    };

    showView('quiz');
    renderCurrentQuestion();
  }

  function launchMode(mode, limit) {
    if (mode === 'exam-sim') {
      const finalPool = shuffleArray(getFilteredPool(ALL_QUESTIONS.filter(function (q) { return q.unit >= 8; })));
      const ekPool = shuffleArray(getFilteredPool(ALL_QUESTIONS.filter(function (q) { return q.unit <= 7; })));
      const pickedFinal = finalPool.slice(0, 17);
      const pickedEk = ekPool.slice(0, 3);
      const combined = shuffleArray(pickedFinal.concat(pickedEk));
      if (combined.length === 0) {
        showToast('Seçili filtrelerde simülasyon sorusu bulunamadı.');
        return;
      }
      startSession({
        title: 'Gerçek Final Simülasyonu (8–14 ağırlıklı)',
        questions: combined,
        shuffleQuestions: false,
        applyFilters: false,
        replaySpec: { type: 'mode', mode: mode, limit: 20 }
      });
      return;
    }

    if (mode === 'mixed-final') {
      const lim = limit || 0;
      startSession({
        title: '8–14. Üniteler Karma' + (lim ? ' (' + lim + ' Soru)' : ''),
        questions: ALL_QUESTIONS.filter(function (q) { return q.unit >= 8; }),
        shuffleQuestions: true,
        limit: lim,
        replaySpec: { type: 'mode', mode: mode, limit: lim }
      });
      return;
    }

    if (mode === 'mixed-ek') {
      const lim = limit || 0;
      startSession({
        title: '1–7. Üniteler Karma' + (lim ? ' (' + lim + ' Soru)' : ''),
        questions: ALL_QUESTIONS.filter(function (q) { return q.unit <= 7; }),
        shuffleQuestions: true,
        limit: lim,
        replaySpec: { type: 'mode', mode: mode, limit: lim }
      });
      return;
    }

    if (mode === 'mixed-all') {
      const lim = limit || 0;
      startSession({
        title: 'Tüm Kitap Karma (1–14)' + (lim ? ' (' + lim + ' Soru)' : ''),
        questions: ALL_QUESTIONS,
        shuffleQuestions: true,
        limit: lim,
        replaySpec: { type: 'mode', mode: mode, limit: lim }
      });
      return;
    }

    if (mode === 'book-final') {
      startSession({
        title: 'Kitap Bölüm Soruları (8–14. Üniteler)',
        questions: ALL_QUESTIONS.filter(function (q) { return q.unit >= 8 && q.isBookQuestion; }),
        shuffleQuestions: els.optShuffleQuestions.checked,
        replaySpec: { type: 'mode', mode: mode, limit: 0 }
      });
      return;
    }

    if (mode === 'book-all') {
      startSession({
        title: 'Kitap Bölüm Soruları (Tüm Üniteler)',
        questions: ALL_QUESTIONS.filter(function (q) { return q.isBookQuestion; }),
        shuffleQuestions: els.optShuffleQuestions.checked,
        replaySpec: { type: 'mode', mode: mode, limit: 0 }
      });
      return;
    }

    if (mode === 'wrong-all') {
      const ids = getWrongQuestionIds();
      const qs = ids.map(function (id) { return QUESTION_BY_ID.get(id); }).filter(Boolean);
      startSession({
        title: 'Yanlış Yaptıklarım Tekrarı',
        questions: qs,
        shuffleQuestions: true,
        applyFilters: false,
        replaySpec: { type: 'mode', mode: 'wrong-all', limit: 0 }
      });
      return;
    }

    if (mode === 'bookmarks') {
      const qs = Array.from(bookmarks).map(function (id) { return QUESTION_BY_ID.get(id); }).filter(Boolean);
      startSession({
        title: 'İşaretlediğim Sorular',
        questions: qs,
        shuffleQuestions: false,
        applyFilters: false,
        replaySpec: { type: 'mode', mode: 'bookmarks', limit: 0 }
      });
    }
  }

  function launchUnit(unitNum, onlyWrong) {
    const u = UNIT_BY_NUM.get(unitNum);
    if (!u) return;
    let qs = u.questions;
    if (onlyWrong) {
      qs = qs.filter(function (q) {
        return progress[q.id] && progress[q.id].status === 'wrong';
      });
    }
    startSession({
      title: 'Ünite ' + u.unitNumber + ': ' + u.shortTitle + (onlyWrong ? ' (Yanlışlar)' : ''),
      questions: qs,
      shuffleQuestions: onlyWrong ? true : els.optShuffleQuestions.checked,
      applyFilters: !onlyWrong,
      replaySpec: { type: 'unit', unitNum: unitNum, onlyWrong: !!onlyWrong }
    });
  }

  /* ========================================================================
     Aktif Soru Render & Etkileşim
     ======================================================================== */
  function updateSessionCounters() {
    if (!session) return;
    let ok = 0;
    let err = 0;
    session.items.forEach(function (it) {
      if (it.chosenDisplayIndex === null) return;
      if (it.chosenDisplayIndex === it.displayCorrectIndex) ok++;
      else err++;
    });

    const total = session.items.length;
    const idx = session.currentIndex;

    els.quizSessionTitle.textContent = session.title;
    els.quizLiveOk.textContent = '✓ ' + ok;
    els.quizLiveErr.textContent = '✗ ' + err;
    els.quizCounterTop.textContent = (idx + 1) + ' / ' + total;
    els.quizCounterBottom.textContent = (idx + 1) + '/' + total;
    els.quizProgressBar.style.width = (((idx + 1) / total) * 100).toFixed(1) + '%';

    els.btnPrevQ.disabled = idx === 0;
    els.btnNextQ.textContent = idx === total - 1 ? 'Sonucu Gör →' : 'Sonraki →';
  }

  function renderCurrentQuestion() {
    if (!session) return;
    const item = session.items[session.currentIndex];
    const q = item.q;
    const answered = item.chosenDisplayIndex !== null;

    updateSessionCounters();

    els.qUnitBadge.textContent = 'Ünite ' + q.unit;
    els.qDiffBadge.textContent = diffLabel(q.difficulty);
    els.qBookBadge.hidden = !q.isBookQuestion;
    els.qPageRef.textContent = 'PDF ' + q.pageRef;
    els.qSubtopic.textContent = q.subtopic;
    els.qStem.innerHTML = formatQuestionStem(q.question);

    const isBm = bookmarks.has(q.id);
    els.btnBookmark.setAttribute('aria-pressed', isBm ? 'true' : 'false');

    // Şıkları render et
    els.optionsList.innerHTML = item.perm.map(function (origIdx, dispIdx) {
      const optText = q.options[origIdx];
      let cls = 'option-btn';
      let icon = '';
      if (answered) {
        if (dispIdx === item.displayCorrectIndex) {
          cls += ' is-correct';
          icon = '✓';
        } else if (dispIdx === item.chosenDisplayIndex) {
          cls += ' is-wrong';
          icon = '✗';
        } else {
          cls += ' is-dimmed';
        }
      }
      return (
        '<button type="button" class="' + cls + '" data-opt-index="' + dispIdx + '"' + (answered ? ' disabled' : '') + '>' +
          '<span class="option-letter">' + LETTERS[dispIdx] + '</span>' +
          '<span class="option-text">' + escapeHtml(optText) + '</span>' +
          (icon ? '<span class="option-status-icon" aria-hidden="true">' + icon + '</span>' : '') +
        '</button>'
      );
    }).join('');

    if (answered) {
      renderExplanation(item);
    } else {
      els.explanationPanel.hidden = true;
      els.expAllDetails.open = false;
    }
  }

  function renderExplanation(item) {
    const q = item.q;
    const chosenDisp = item.chosenDisplayIndex;
    const correctDisp = item.displayCorrectIndex;
    const isCorrect = chosenDisp === correctDisp;

    els.explanationPanel.hidden = false;
    els.expAllDetails.open = false;

    if (isCorrect) {
      els.expVerdictBanner.className = 'exp-banner exp-banner-ok';
      els.expVerdictBanner.innerHTML = '<span>✓ Doğru cevap! (' + LETTERS[correctDisp] + ' şıkkı)</span>';
      els.expWrongBox.hidden = true;
      els.expCorrectTitle.textContent = 'PDF pekiştirme açıklaması';
    } else {
      const chosenOrigIdx = item.perm[chosenDisp];
      els.expVerdictBanner.className = 'exp-banner exp-banner-err';
      els.expVerdictBanner.innerHTML = '<span>✗ Yanlış cevap — Doğru şık: ' + LETTERS[correctDisp] + '</span>';
      els.expWrongBox.hidden = false;
      els.expWrongTitle.textContent = 'Seçtiğin ' + LETTERS[chosenDisp] + ' şıkkı PDF verisine göre neden yanlış?';
      els.expWrongText.textContent = q.optionExplanations[chosenOrigIdx];
      els.expCorrectTitle.textContent = 'PDF\'ye göre doğru bilgi (' + LETTERS[correctDisp] + ' şıkkı)';
    }

    els.expPageTag.textContent = 'PDF ' + q.pageRef;
    els.expCorrectText.textContent = q.correctExplanation;
    els.expTipText.textContent = q.memoryTip;

    // Tüm 5 şıkkın analizi (gösterilen A-E sırasıyla)
    els.expAllList.innerHTML = item.perm.map(function (origIdx, dispIdx) {
      let rowCls = 'all-opt-row';
      let tag = '';
      if (dispIdx === correctDisp) {
        rowCls += ' row-correct';
        tag = ' · Doğru cevap';
      } else if (dispIdx === chosenDisp && !isCorrect) {
        rowCls += ' row-chosen-wrong';
        tag = ' · Senin seçimin';
      }
      return (
        '<div class="' + rowCls + '">' +
          '<div class="all-opt-head">' + LETTERS[dispIdx] + ') ' + escapeHtml(q.options[origIdx]) + tag + '</div>' +
          '<div class="all-opt-desc">' + escapeHtml(q.optionExplanations[origIdx]) + '</div>' +
        '</div>'
      );
    }).join('');
  }

  function selectOption(dispIdx) {
    if (!session) return;
    const item = session.items[session.currentIndex];
    if (item.chosenDisplayIndex !== null) return;

    item.chosenDisplayIndex = dispIdx;
    const isCorrect = dispIdx === item.displayCorrectIndex;
    const qid = item.q.id;

    const prev = progress[qid] || { attempts: 0 };
    progress[qid] = {
      status: isCorrect ? 'correct' : 'wrong',
      attempts: (prev.attempts || 0) + 1,
      lastSeen: Date.now()
    };
    saveProgress();
    renderHomeStats();
    renderCurrentQuestion();

    // Mobilde açıklama paneline nazikçe kaydır (yanlışsa hemen görünsün)
    if (!isCorrect && window.innerWidth <= 700) {
      setTimeout(function () {
        els.explanationPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 60);
    }
  }

  function goToQuestion(index) {
    if (!session) return;
    if (index < 0 || index >= session.items.length) return;
    session.currentIndex = index;
    renderCurrentQuestion();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function nextOrFinish() {
    if (!session) return;
    if (session.currentIndex < session.items.length - 1) {
      goToQuestion(session.currentIndex + 1);
    } else {
      finishSession();
    }
  }

  /* ========================================================================
     Soru Haritası Modalı
     ======================================================================== */
  function openNavModal() {
    if (!session) return;
    els.navGrid.innerHTML = session.items.map(function (it, i) {
      let cls = 'nav-cell';
      if (i === session.currentIndex) cls += ' is-current';
      if (it.chosenDisplayIndex !== null) {
        cls += it.chosenDisplayIndex === it.displayCorrectIndex ? ' is-ok' : ' is-err';
      }
      if (bookmarks.has(it.q.id)) cls += ' is-bookmarked';
      return '<button type="button" class="' + cls + '" data-jump-idx="' + i + '">' + (i + 1) + '</button>';
    }).join('');
    els.navModal.hidden = false;
  }

  function closeNavModal() {
    els.navModal.hidden = true;
  }

  /* ========================================================================
     Sonuç Ekranı & Hata Analizi
     ======================================================================== */
  function finishSession() {
    closeNavModal();
    if (!session) return;

    let ok = 0;
    let err = 0;
    let empty = 0;
    const mistakes = [];
    const byUnit = new Map();

    session.items.forEach(function (it) {
      const uNum = it.q.unit;
      if (!byUnit.has(uNum)) byUnit.set(uNum, { ok: 0, err: 0, empty: 0, total: 0 });
      const rec = byUnit.get(uNum);
      rec.total++;

      if (it.chosenDisplayIndex === null) {
        empty++;
        rec.empty++;
      } else if (it.chosenDisplayIndex === it.displayCorrectIndex) {
        ok++;
        rec.ok++;
      } else {
        err++;
        rec.err++;
        mistakes.push(it);
      }
    });

    const total = session.items.length;
    const pct = total > 0 ? Math.round((ok / total) * 100) : 0;

    els.resPct.textContent = '%' + pct;
    els.resCircle.className = 'results-score-circle' + (pct >= 80 ? ' score-high' : (pct < 50 ? ' score-low' : ''));
    els.resOk.textContent = ok;
    els.resErr.textContent = err;
    els.resEmpty.textContent = empty;

    if (pct === 100 && empty === 0) {
      els.resTitle.textContent = 'Kusursuz: Tam Puan!';
      els.resSubtitle.textContent = session.title + ' oturumundaki tüm soruları hatasız tamamladın.';
    } else if (pct >= 85) {
      els.resTitle.textContent = 'Harika Gidiyorsun!';
      els.resSubtitle.textContent = session.title + ' oturumunda çok güçlü bir performans çıkardın. Kalan birkaç eksiği aşağıdan temizleyebilirsin.';
    } else if (pct >= 65) {
      els.resTitle.textContent = 'İyi Temel, Tekrarla 100\'e Çık';
      els.resSubtitle.textContent = session.title + ' tamamlandı. Yanlış yaptığın soruların PDF açıklamalarına göz atıp tekrar çöz.';
    } else {
      els.resTitle.textContent = 'Eksikler Netleşti — Şimdi Pekiştirme Zamanı';
      els.resSubtitle.textContent = session.title + ' oturumunda zorlandığın noktalar aşağıda özetlendi. Yanlışlarını tekrar çözerek hızla kalıcı hale getirebilirsin.';
    }

    if (mistakes.length > 0) {
      els.btnRetrySessionWrong.hidden = false;
      els.btnRetrySessionWrong.textContent = 'Bu Oturumdaki Yanlışları Tekrar Çöz (' + mistakes.length + ')';
    } else {
      els.btnRetrySessionWrong.hidden = true;
    }

    // Ünite bazlı dağılım (birden fazla ünite varsa göster)
    if (byUnit.size > 1) {
      els.resUnitBreakdownCard.hidden = false;
      const sortedUnits = Array.from(byUnit.keys()).sort(function (a, b) { return a - b; });
      els.resUnitBreakdown.innerHTML = sortedUnits.map(function (uNum) {
        const rec = byUnit.get(uNum);
        const u = UNIT_BY_NUM.get(uNum);
        const okW = ((rec.ok / rec.total) * 100).toFixed(1);
        const errW = ((rec.err / rec.total) * 100).toFixed(1);
        return (
          '<div class="breakdown-row">' +
            '<div class="breakdown-name">Ünite ' + uNum + ' — ' + escapeHtml(u ? u.shortTitle : '') + '</div>' +
            '<div class="breakdown-score">✓ ' + rec.ok + ' · ✗ ' + rec.err + ' / ' + rec.total + '</div>' +
            '<div class="progress-track breakdown-bar">' +
              '<div class="progress-fill-ok" style="width:' + okW + '%"></div>' +
              '<div class="progress-fill-err" style="width:' + errW + '%"></div>' +
            '</div>' +
          '</div>'
        );
      }).join('');
    } else {
      els.resUnitBreakdownCard.hidden = true;
    }

    // Yanlışların PDF özet listesi
    if (mistakes.length > 0) {
      els.resMistakesCard.hidden = false;
      els.resMistakesList.innerHTML = mistakes.map(function (it, idx) {
        const q = it.q;
        const chosenOrig = it.perm[it.chosenDisplayIndex];
        const correctOrig = it.perm[it.displayCorrectIndex];
        return (
          '<div class="mistake-card">' +
            '<div class="q-badges">' +
              '<span class="badge badge-accent">Ünite ' + q.unit + '</span>' +
              '<span class="q-page-ref">PDF ' + escapeHtml(q.pageRef) + '</span>' +
            '</div>' +
            '<div class="mistake-q">' + (idx + 1) + ') ' + escapeHtml(q.question) + '</div>' +
            '<div class="mistake-ans-line mistake-ans-wrong">' +
              '<strong>Senin seçimin:</strong> ' + escapeHtml(q.options[chosenOrig]) + '<br />' +
              '<strong>Neden yanlış:</strong> ' + escapeHtml(q.optionExplanations[chosenOrig]) +
            '</div>' +
            '<div class="mistake-ans-line mistake-ans-correct">' +
              '<strong>Doğru cevap:</strong> ' + escapeHtml(q.options[correctOrig]) + '<br />' +
              '<strong>PDF açıklaması:</strong> ' + escapeHtml(q.correctExplanation) +
            '</div>' +
            '<div class="mistake-tip"><strong>Akılda tut:</strong> ' + escapeHtml(q.memoryTip) + '</div>' +
          '</div>'
        );
      }).join('');
    } else {
      els.resMistakesCard.hidden = true;
    }

    // Yeniden denemek için bu oturumun yanlış sorularını sakla
    session.lastMistakeQuestions = mistakes.map(function (m) { return m.q; });
    showView('results');
  }

  /* ========================================================================
     Olay Dinleyicileri
     ======================================================================== */
  function bindEvents() {
    els.btnThemeToggle.addEventListener('click', toggleTheme);

    els.btnHomeBrand.addEventListener('click', function () {
      closeNavModal();
      showView('home');
    });

    els.btnTopWrong.addEventListener('click', function () {
      closeNavModal();
      launchMode('wrong-all', 0);
    });

    els.btnHomeWrong.addEventListener('click', function () {
      launchMode('wrong-all', 0);
    });

    els.btnHomeBookmarks.addEventListener('click', function () {
      launchMode('bookmarks', 0);
    });

    els.btnResetProgress.addEventListener('click', function () {
      if (!confirm('Çözdüğün soru istatistiklerini ve yanlış listeni sıfırlamak istediğine emin misin? (İşaretlediklerin korunur.)')) {
        return;
      }
      progress = {};
      saveProgress();
      renderHomeStats();
      renderUnitGrids();
      updateMixerSummary();
      showToast('Çalışma ilerlemesi sıfırlandı.');
    });

    // Tercihler değişince özel karma sayacını güncelle
    els.filterDifficulty.addEventListener('change', updateMixerSummary);
    els.optOnlyUnsolved.addEventListener('change', updateMixerSummary);
    els.mixerLimit.addEventListener('change', updateMixerSummary);

    // Ana sayfadaki mod ve ünite butonları (event delegation)
    els.viewHome.addEventListener('click', function (e) {
      const modeBtn = e.target.closest('[data-mode]');
      if (modeBtn) {
        const mode = modeBtn.getAttribute('data-mode');
        const lim = parseInt(modeBtn.getAttribute('data-limit') || '0', 10);
        launchMode(mode, lim);
        return;
      }

      const unitBtn = e.target.closest('[data-unit-start]');
      if (unitBtn) {
        launchUnit(parseInt(unitBtn.getAttribute('data-unit-start'), 10), false);
        return;
      }

      const unitWrongBtn = e.target.closest('[data-unit-wrong]');
      if (unitWrongBtn) {
        launchUnit(parseInt(unitWrongBtn.getAttribute('data-unit-wrong'), 10), true);
        return;
      }

      const chip = e.target.closest('[data-mix-unit]');
      if (chip) {
        const uNum = parseInt(chip.getAttribute('data-mix-unit'), 10);
        if (customSelectedUnits.has(uNum)) customSelectedUnits.delete(uNum);
        else customSelectedUnits.add(uNum);
        chip.classList.toggle('selected', customSelectedUnits.has(uNum));
        updateMixerSummary();
      }
    });

    // Özel karma aç/kapa ve presetler
    els.btnToggleMixer.addEventListener('click', function () {
      const expanded = els.btnToggleMixer.getAttribute('aria-expanded') === 'true';
      els.btnToggleMixer.setAttribute('aria-expanded', expanded ? 'false' : 'true');
      els.customMixerBody.hidden = expanded;
    });

    els.mixerSelectFinal.addEventListener('click', function () {
      customSelectedUnits = new Set([8, 9, 10, 11, 12, 13, 14]);
      renderMixerChips();
    });
    els.mixerSelectEk.addEventListener('click', function () {
      customSelectedUnits = new Set([1, 2, 3, 4, 5, 6, 7]);
      renderMixerChips();
    });
    els.mixerSelectAll.addEventListener('click', function () {
      customSelectedUnits = new Set(DATA.units.map(function (u) { return u.unitNumber; }));
      renderMixerChips();
    });
    els.mixerClear.addEventListener('click', function () {
      customSelectedUnits = new Set();
      renderMixerChips();
    });

    els.btnStartCustomMix.addEventListener('click', function () {
      const sortedNums = Array.from(customSelectedUnits).sort(function (a, b) { return a - b; });
      if (sortedNums.length === 0) return;
      const lim = parseInt(els.mixerLimit.value, 10) || 0;
      const qs = ALL_QUESTIONS.filter(function (q) { return customSelectedUnits.has(q.unit); });
      startSession({
        title: 'Özel Karma (Ünite ' + sortedNums.join(', ') + ')',
        questions: qs,
        shuffleQuestions: true,
        limit: lim,
        replaySpec: { type: 'custom', units: sortedNums, limit: lim }
      });
    });

    // Quiz ekranı kontrolleri
    els.btnQuizBack.addEventListener('click', function () {
      showView('home');
    });

    els.optionsList.addEventListener('click', function (e) {
      const optBtn = e.target.closest('[data-opt-index]');
      if (!optBtn || optBtn.disabled) return;
      selectOption(parseInt(optBtn.getAttribute('data-opt-index'), 10));
    });

    els.btnBookmark.addEventListener('click', function () {
      if (!session) return;
      const qid = session.items[session.currentIndex].q.id;
      if (bookmarks.has(qid)) {
        bookmarks.delete(qid);
        showToast('İşaret kaldırıldı');
      } else {
        bookmarks.add(qid);
        showToast('Soru işaretlendi');
      }
      saveBookmarks();
      els.btnBookmark.setAttribute('aria-pressed', bookmarks.has(qid) ? 'true' : 'false');
    });

    els.btnPrevQ.addEventListener('click', function () {
      if (session && session.currentIndex > 0) {
        goToQuestion(session.currentIndex - 1);
      }
    });

    els.btnNextQ.addEventListener('click', nextOrFinish);

    els.btnOpenMap.addEventListener('click', openNavModal);
    els.btnOpenMapBottom.addEventListener('click', openNavModal);
    els.btnCloseMap.addEventListener('click', closeNavModal);
    els.navModal.addEventListener('click', function (e) {
      if (e.target === els.navModal) closeNavModal();
    });

    els.navGrid.addEventListener('click', function (e) {
      const cell = e.target.closest('[data-jump-idx]');
      if (!cell) return;
      closeNavModal();
      goToQuestion(parseInt(cell.getAttribute('data-jump-idx'), 10));
    });

    els.btnFinishFromMap.addEventListener('click', finishSession);

    // Sonuç ekranı kontrolleri
    els.btnResultsHome.addEventListener('click', function () {
      showView('home');
    });

    els.btnRetrySessionWrong.addEventListener('click', function () {
      if (!session || !session.lastMistakeQuestions || session.lastMistakeQuestions.length === 0) return;
      startSession({
        title: 'Yanlışların Tekrarı',
        questions: session.lastMistakeQuestions,
        shuffleQuestions: true,
        applyFilters: false,
        replaySpec: session.replaySpec
      });
    });

    els.btnReplayMode.addEventListener('click', function () {
      if (!session || !session.replaySpec) {
        showView('home');
        return;
      }
      const spec = session.replaySpec;
      if (spec.type === 'mode') {
        launchMode(spec.mode, spec.limit);
      } else if (spec.type === 'unit') {
        launchUnit(spec.unitNum, spec.onlyWrong);
      } else if (spec.type === 'custom') {
        const set = new Set(spec.units);
        const qs = ALL_QUESTIONS.filter(function (q) { return set.has(q.unit); });
        startSession({
          title: 'Özel Karma (Ünite ' + spec.units.join(', ') + ')',
          questions: qs,
          shuffleQuestions: true,
          limit: spec.limit,
          replaySpec: spec
        });
      }
    });

    // Klavye kısayolları (masaüstü için hızlı çalışma)
    document.addEventListener('keydown', function (e) {
      if (els.viewQuiz.hidden) return;
      if (!els.navModal.hidden) {
        if (e.key === 'Escape') closeNavModal();
        return;
      }
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) {
        return;
      }
      const key = e.key.toLowerCase();
      const letterMap = { a: 0, b: 1, c: 2, d: 3, e: 4, '1': 0, '2': 1, '3': 2, '4': 3, '5': 4 };
      if (key in letterMap) {
        const item = session && session.items[session.currentIndex];
        if (item && item.chosenDisplayIndex === null) {
          e.preventDefault();
          selectOption(letterMap[key]);
        }
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        nextOrFinish();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (session && session.currentIndex > 0) goToQuestion(session.currentIndex - 1);
      } else if (key === 'f') {
        e.preventDefault();
        els.btnBookmark.click();
      }
    });
  }

  /* ========================================================================
     Başlatma
     ======================================================================== */
  function init() {
    syncThemeUI();
    renderHomeStats();
    renderUnitGrids();
    renderMixerChips();
    bindEvents();
  }

  init();
})();
