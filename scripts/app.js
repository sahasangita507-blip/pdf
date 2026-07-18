/**
 * eBookForge — App.js
 * Main application orchestrator: routing, state, event handling,
 * wizard logic, dashboard, and module integration.
 */

// ─── Global App State ────────────────────────────────────────────
const App = {
  currentView: 'dashboard',
  currentProjectId: null,
  wizardStep: 1,
  totalWizardSteps: 5,
  wizardData: {},
  parsedDocx: null,
  secondaryKeywords: [],
  selectedTemplate: 'corporate',
  editor: null,
  store: null,
  promptGenerator: null,
  tocGenerator: null,
  brandingSystem: null,
  pdfExporter: null,
  contextMenuTarget: null,
};

// ─── DOM Helpers ─────────────────────────────────────────────────
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
const show = (el) => el && el.classList.remove('hidden');
const hide = (el) => el && el.classList.add('hidden');
const toggle = (el, force) => el && el.classList.toggle('hidden', force);

// ─── Toast System ────────────────────────────────────────────────
function showToast(message, type = 'info', duration = 3500) {
  const container = $('#toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  const icons = {
    success: '✓', error: '✕', warning: '⚠', info: 'ℹ'
  };
  toast.innerHTML = `<span class="toast-icon">${icons[type] || 'ℹ'}</span><span class="toast-msg">${message}</span>`;
  container.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('visible'));
  setTimeout(() => {
    toast.classList.remove('visible');
    setTimeout(() => toast.remove(), 400);
  }, duration);
}

// ─── Router / View Switcher ──────────────────────────────────────
function navigateTo(view, projectId = null) {
  // Hide all views
  $$('.view').forEach(v => v.classList.remove('active'));
  $$('.nav-link').forEach(l => l.classList.remove('active'));

  App.currentView = view;

  const viewEl = $(`#view-${view}`);
  if (viewEl) viewEl.classList.add('active');

  const navEl = $(`#nav-${view}`) || $(`[data-view="${view}"]`);
  if (navEl) navEl.classList.add('active');

  // View-specific init
  if (view === 'dashboard') {
    renderDashboard();
  } else if (view === 'create') {
    initWizard();
  } else if (view === 'editor' && projectId) {
    App.currentProjectId = projectId;
    initEditor(projectId);
  } else if (view === 'brand') {
    loadGlobalBrandSettings();
  }
}

// ─── Navigation Event Bindings ───────────────────────────────────
function bindNavigation() {
  $$('.nav-link').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const view = link.dataset.view || 'dashboard';
      navigateTo(view);
    });
  });

  $('[data-view="create"]') && document.querySelectorAll('[data-view="create"]').forEach(el => {
    el.addEventListener('click', (e) => { e.preventDefault(); navigateTo('create'); });
  });

  $('#create-new-btn')?.addEventListener('click', () => navigateTo('create'));
  $('#empty-create-btn')?.addEventListener('click', () => navigateTo('create'));
  $('#nav-create-btn')?.addEventListener('click', () => navigateTo('create'));
  $('#account-avatar')?.addEventListener('click', () => navigateTo('account'));
}

// ─── Theme Toggle ────────────────────────────────────────────────
function initTheme() {
  const savedTheme = localStorage.getItem('ebook-theme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);
  updateThemeIcon(savedTheme);

  $('#theme-toggle')?.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('ebook-theme', next);
    updateThemeIcon(next);
  });
}

function updateThemeIcon(theme) {
  const btn = $('#theme-toggle');
  if (!btn) return;
  const sun = btn.querySelector('.sun-icon, .sun-circle');
  const moon = btn.querySelector('.moon-icon');
  if (theme === 'dark') {
    btn.querySelectorAll('.sun-icon, .sun-circle').forEach(el => el.classList.remove('hidden'));
    moon && moon.classList.add('hidden');
  } else {
    btn.querySelectorAll('.sun-icon, .sun-circle').forEach(el => el.classList.add('hidden'));
    moon && moon.classList.remove('hidden');
  }
}

// ─── Dashboard ───────────────────────────────────────────────────
function renderDashboard() {
  const projects = App.store.getAllProjects();
  updateStats(projects);
  renderProjectCards(projects);
}

function updateStats(projects) {
  const ready = projects.filter(p => p.status === 'ready').length;
  const draft = projects.filter(p => p.status === 'draft').length;
  const published = projects.filter(p => p.status === 'published').length;

  $('#stat-total').textContent = projects.length;
  $('#stat-ready').textContent = ready;
  $('#stat-draft').textContent = draft;
  $('#stat-published').textContent = published;
}

function renderProjectCards(projects) {
  const grid = $('#projects-grid');
  const emptyState = $('#empty-state');
  const search = $('#search-input')?.value.toLowerCase() || '';
  const statusFilter = $('#status-filter')?.value || 'all';
  const sort = $('#sort-select')?.value || 'updated';

  let filtered = projects.filter(p => {
    const matchSearch = !search ||
      p.title.toLowerCase().includes(search) ||
      (p.author || '').toLowerCase().includes(search) ||
      (p.company?.name || '').toLowerCase().includes(search);
    const matchStatus = statusFilter === 'all' || p.status === statusFilter;
    return matchSearch && matchStatus;
  });

  filtered.sort((a, b) => {
    if (sort === 'title') return a.title.localeCompare(b.title);
    if (sort === 'created') return new Date(b.createdAt) - new Date(a.createdAt);
    return new Date(b.updatedAt) - new Date(a.updatedAt);
  });

  if (filtered.length === 0) {
    grid.innerHTML = '';
    show(emptyState);
    return;
  }

  hide(emptyState);
  const coverGradients = [
    'linear-gradient(135deg,#7c3aed,#a78bfa)',
    'linear-gradient(135deg,#0ea5e9,#06b6d4)',
    'linear-gradient(135deg,#f59e0b,#ef4444)',
    'linear-gradient(135deg,#10b981,#06b6d4)',
    'linear-gradient(135deg,#be185d,#f472b6)',
    'linear-gradient(135deg,#1d4ed8,#7c3aed)',
  ];

  grid.innerHTML = filtered.map((p, i) => {
    const grad = p.company?.primaryColor
      ? `linear-gradient(135deg,${p.company.primaryColor},${p.company.secondaryColor || '#06b6d4'})`
      : coverGradients[i % coverGradients.length];
    const statusMap = {
      draft: 'badge-draft', processing: 'badge-processing',
      ready: 'badge-ready', published: 'badge-published'
    };
    const updated = formatDate(p.updatedAt);
    const created = formatDate(p.createdAt);

    return `
      <div class="project-card" data-id="${p.id}" style="animation-delay:${i * 60}ms">
        <div class="project-card-cover" style="background:${grad}">
          ${p.company?.logo ? `<img src="${p.company.logo}" class="cover-logo" alt="logo"/>` : ''}
          <div class="cover-title-overlay">
            <div class="cover-ebook-title">${escHtml(p.title)}</div>
            ${p.subtitle ? `<div class="cover-ebook-sub">${escHtml(p.subtitle)}</div>` : ''}
          </div>
          <span class="badge ${statusMap[p.status] || 'badge-draft'} card-badge">${capitalize(p.status)}</span>
          <div class="card-hover-overlay">
            <button class="btn btn-primary btn-sm" data-action="edit" data-id="${p.id}">
              Open Editor
            </button>
            <button class="btn btn-ghost btn-sm" data-action="preview" data-id="${p.id}">
              Preview
            </button>
          </div>
        </div>
        <div class="project-card-info">
          <div class="card-title">${escHtml(p.title)}</div>
          <div class="card-meta">
            ${p.author ? `<span>${escHtml(p.author)}</span>` : ''}
            ${p.company?.name ? `<span>· ${escHtml(p.company.name)}</span>` : ''}
          </div>
          <div class="card-dates">Updated ${updated} · Created ${created}</div>
          <div class="project-card-actions">
            <button class="card-action-btn" data-action="edit" data-id="${p.id}" title="Edit">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              Edit
            </button>
            <button class="card-action-btn" data-action="duplicate" data-id="${p.id}" title="Duplicate">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
              Duplicate
            </button>
            <button class="card-action-btn" data-action="rename" data-id="${p.id}" title="Rename">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>
              Rename
            </button>
            <button class="card-action-btn card-action-danger" data-action="delete" data-id="${p.id}" title="Delete">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
              Delete
            </button>
          </div>
        </div>
      </div>`;
  }).join('');

  // Bind card actions
  grid.querySelectorAll('[data-action]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      handleCardAction(btn.dataset.action, btn.dataset.id);
    });
  });
}

function handleCardAction(action, id) {
  switch (action) {
    case 'edit': navigateTo('editor', id); break;
    case 'preview': openProjectPreview(id); break;
    case 'duplicate':
      const dup = App.store.duplicateProject(id);
      if (dup) { showToast('Project duplicated!', 'success'); renderDashboard(); }
      break;
    case 'rename': openRenameModal(id); break;
    case 'delete': openDeleteModal(id); break;
  }
}

// ─── Filter/Search Bindings ───────────────────────────────────────
function bindDashboardFilters() {
  const searchInput = $('#search-input');
  const statusFilter = $('#status-filter');
  const sortSelect = $('#sort-select');

  let searchTimeout;
  searchInput?.addEventListener('input', () => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => renderProjectCards(App.store.getAllProjects()), 200);
  });
  statusFilter?.addEventListener('change', () => renderProjectCards(App.store.getAllProjects()));
  sortSelect?.addEventListener('change', () => renderProjectCards(App.store.getAllProjects()));
}

// ─── Modals ──────────────────────────────────────────────────────
let renameTargetId = null;
let deleteTargetId = null;

function openRenameModal(id) {
  renameTargetId = id;
  const project = App.store.getProject(id);
  if (!project) return;
  $('#rename-input').value = project.title;
  show($('#rename-modal'));
  setTimeout(() => $('#rename-input').focus(), 100);
}

function bindRenameModal() {
  $('#rename-confirm')?.addEventListener('click', () => {
    const newTitle = $('#rename-input').value.trim();
    if (!newTitle) { showToast('Please enter a title', 'warning'); return; }
    App.store.updateProject(renameTargetId, { title: newTitle, updatedAt: new Date().toISOString() });
    hide($('#rename-modal'));
    showToast('eBook renamed!', 'success');
    renderDashboard();
  });
  $('#rename-cancel')?.addEventListener('click', () => hide($('#rename-modal')));
  $('#rename-close')?.addEventListener('click', () => hide($('#rename-modal')));
  $('#rename-input')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#rename-confirm').click(); });
}

function openDeleteModal(id) {
  deleteTargetId = id;
  const project = App.store.getProject(id);
  if (!project) return;
  $('#delete-title-display').textContent = `"${project.title}"`;
  show($('#delete-modal'));
}

function bindDeleteModal() {
  $('#delete-confirm')?.addEventListener('click', () => {
    App.store.deleteProject(deleteTargetId);
    hide($('#delete-modal'));
    showToast('eBook deleted', 'info');
    renderDashboard();
  });
  $('#delete-cancel')?.addEventListener('click', () => hide($('#delete-modal')));
  $('#delete-close')?.addEventListener('click', () => hide($('#delete-modal')));
}

// Close modals on overlay click
document.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal-overlay')) {
    $$('.modal-overlay').forEach(m => hide(m));
  }
});

// ─── Setup Wizard ────────────────────────────────────────────────
function initWizard() {
  App.wizardStep = 1;
  App.wizardData = {
    title: '', subtitle: '', author: '', language: 'en',
    audience: '', size: 'a4',
    company: { name: '', website: '', logo: '', primaryColor: '#7c3aed', secondaryColor: '#06b6d4', font: 'Inter' },
    keywords: { primary: '', secondary: [], style: 'bold', hyperlinkEnabled: true, linkUrl: '', limitLinks: true },
    content: { mode: 'original' },
    options: { genImagePrompts: true, genCoverPrompt: true, addToc: true, addAbout: true },
    template: 'corporate',
    aiMode: 'original',
  };
  App.secondaryKeywords = [];
  App.parsedDocx = null;

  updateWizardUI();
  clearWizardForm();
}

function clearWizardForm() {
  // Reset fields
  ['ebook-title','ebook-subtitle','ebook-author','primary-keyword'].forEach(id => {
    const el = $(`#${id}`); if (el) el.value = '';
  });
  $('#secondary-chips').innerHTML = '';
  hide($('#upload-success'));
  hide($('#content-preview'));
  show($('#upload-zone'));
  clearInterval(App._autoSaveInterval);
}

function updateWizardUI() {
  const step = App.wizardStep;
  const total = App.totalWizardSteps;

  // Update step items
  $$('.step-item').forEach(item => {
    const itemStep = parseInt(item.dataset.step);
    item.classList.toggle('active', itemStep === step);
    item.classList.toggle('completed', itemStep < step);
  });

  // Update step content
  $$('.wizard-step').forEach(s => s.classList.remove('active'));
  const activeStep = $(`#step-${step}`);
  if (activeStep) activeStep.classList.add('active');

  // Update buttons
  const backBtn = $('#wizard-back-btn');
  const nextBtn = $('#wizard-next-btn');
  if (backBtn) backBtn.disabled = step === 1;
  if (nextBtn) {
    if (step === total) {
      nextBtn.innerHTML = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/></svg> Generate eBook`;
    } else {
      nextBtn.innerHTML = `Next <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>`;
    }
  }

  // Update progress
  const pct = (step / total) * 100;
  const fill = $('#wizard-progress-fill');
  if (fill) fill.style.width = `${pct}%`;
}

function validateStep(step) {
  if (step === 1) {
    const title = $('#ebook-title')?.value.trim();
    const author = $('#ebook-author')?.value.trim();
    if (!title) { showToast('Please enter an eBook title', 'warning'); return false; }
    if (!author) { showToast('Please enter the author name', 'warning'); return false; }
    App.wizardData.title = title;
    App.wizardData.subtitle = $('#ebook-subtitle')?.value.trim() || '';
    App.wizardData.author = author;
    App.wizardData.language = $('#ebook-language')?.value || 'en';
    App.wizardData.audience = $('#ebook-audience')?.value.trim() || '';
    App.wizardData.size = $('#ebook-size')?.value || 'a4';
  } else if (step === 2) {
    App.wizardData.company.name = $('#company-name')?.value.trim() || '';
    App.wizardData.company.website = $('#company-website')?.value.trim() || '';
    App.wizardData.company.primaryColor = $('#brand-primary-color')?.value || '#7c3aed';
    App.wizardData.company.secondaryColor = $('#brand-secondary-color')?.value || '#06b6d4';
    App.wizardData.company.font = $('#brand-font')?.value || 'Inter';
  } else if (step === 3) {
    // DOCX is optional — blank is fine
    if (!App.parsedDocx && App.wizardData.aiMode !== 'generate') {
      // No content uploaded, we'll generate from topic
    }
  } else if (step === 4) {
    App.wizardData.keywords.primary = $('#primary-keyword')?.value.trim() || '';
    App.wizardData.keywords.secondary = App.secondaryKeywords;
    const styleEl = document.querySelector('input[name="keyword-style"]:checked');
    App.wizardData.keywords.style = styleEl?.value || 'bold';
    App.wizardData.keywords.linkUrl = $('#custom-link-url')?.value.trim() || '';
    App.wizardData.keywords.hyperlinkEnabled = $('#auto-link-check')?.checked || false;
    App.wizardData.keywords.limitLinks = $('#limit-links-check')?.checked || true;
  } else if (step === 5) {
    const aiModeEl = document.querySelector('input[name="ai-mode"]:checked');
    App.wizardData.aiMode = aiModeEl?.value || 'original';
    App.wizardData.template = App.selectedTemplate;
    App.wizardData.options.genImagePrompts = $('#gen-image-prompts')?.checked || true;
    App.wizardData.options.genCoverPrompt = $('#gen-cover-prompt')?.checked || true;
    App.wizardData.options.addToc = $('#add-toc')?.checked || true;
    App.wizardData.options.addAbout = $('#add-about')?.checked || true;
  }
  return true;
}

function bindWizardButtons() {
  $('#wizard-next-btn')?.addEventListener('click', async () => {
    if (!validateStep(App.wizardStep)) return;
    if (App.wizardStep < App.totalWizardSteps) {
      App.wizardStep++;
      updateWizardUI();
    } else {
      await generateEBook();
    }
  });

  $('#wizard-back-btn')?.addEventListener('click', () => {
    if (App.wizardStep > 1) {
      App.wizardStep--;
      updateWizardUI();
    }
  });
}

// ─── Logo Upload (Setup Step 2) ───────────────────────────────────
function bindLogoUpload() {
  const logoArea = $('#logo-upload-area');
  const logoInput = $('#logo-file-input');
  const logoPreview = $('#logo-preview');
  const logoPlaceholder = $('#logo-placeholder');
  const logoRemoveBtn = $('#logo-remove-btn');

  logoArea?.addEventListener('click', () => logoInput?.click());

  logoInput?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const base64 = ev.target.result;
      App.wizardData.company.logo = base64;
      logoPreview.src = base64;
      show(logoPreview);
      hide(logoPlaceholder);
      show(logoRemoveBtn);
    };
    reader.readAsDataURL(file);
  });

  logoRemoveBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    App.wizardData.company.logo = '';
    logoPreview.src = '';
    logoInput.value = '';
    hide(logoPreview);
    show(logoPlaceholder);
    hide(logoRemoveBtn);
  });
}

// ─── Color Pickers ────────────────────────────────────────────────
function bindColorPickers() {
  // Sync color input ↔ hex text input
  const syncColor = (colorInput, hexInput, dataKey) => {
    colorInput?.addEventListener('input', () => {
      if (hexInput) hexInput.value = colorInput.value;
    });
    hexInput?.addEventListener('input', () => {
      const val = hexInput.value;
      if (/^#[0-9a-f]{6}$/i.test(val) && colorInput) colorInput.value = val;
    });
  };

  syncColor($('#brand-primary-color'), $('#brand-primary-hex'), 'primary');
  syncColor($('#brand-secondary-color'), $('#brand-secondary-hex'), 'secondary');
  syncColor($('#global-primary-color'), $('#global-primary-hex'));
  syncColor($('#global-secondary-color'), $('#global-secondary-hex'));

  // Preset swatches
  $$('.color-preset').forEach(swatch => {
    swatch.addEventListener('click', () => {
      const primary = swatch.dataset.primary;
      const secondary = swatch.dataset.secondary;
      const pc = $('#brand-primary-color'); if (pc) pc.value = primary;
      const ph = $('#brand-primary-hex'); if (ph) ph.value = primary;
      const sc = $('#brand-secondary-color'); if (sc) sc.value = secondary;
      const sh = $('#brand-secondary-hex'); if (sh) sh.value = secondary;
    });
  });
}

// ─── DOCX Upload ─────────────────────────────────────────────────
function bindDocxUpload() {
  const uploadZone = $('#upload-zone');
  const docxInput = $('#docx-input');
  const uploadLink = $('#upload-link-btn');
  const uploadSuccess = $('#upload-success');
  const contentPreview = $('#content-preview');
  const removeBtn = $('#upload-remove-btn');
  const startBlank = $('#start-blank-btn');

  uploadLink?.addEventListener('click', (e) => { e.stopPropagation(); docxInput?.click(); });
  uploadZone?.addEventListener('click', () => docxInput?.click());

  uploadZone?.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadZone.classList.add('dragover');
  });
  uploadZone?.addEventListener('dragleave', () => uploadZone.classList.remove('dragover'));
  uploadZone?.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadZone.classList.remove('dragover');
    const file = e.dataTransfer.files[0];
    if (file) handleDocxFile(file);
  });

  docxInput?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) handleDocxFile(file);
  });

  removeBtn?.addEventListener('click', () => {
    App.parsedDocx = null;
    docxInput.value = '';
    hide(uploadSuccess);
    hide(contentPreview);
    show(uploadZone);
  });

  startBlank?.addEventListener('click', () => {
    App.parsedDocx = null;
    App.wizardData.aiMode = 'generate';
    // Select "Generate from Topic" in step 5
    const genRadio = document.querySelector('input[name="ai-mode"][value="generate"]');
    if (genRadio) genRadio.checked = true;
    showToast('Will generate content from your title and keywords', 'info');
    // Advance to next step
    if (!validateStep(3)) return;
    App.wizardStep++;
    updateWizardUI();
  });
}

async function handleDocxFile(file) {
  if (!file.name.match(/\.(doc|docx)$/i)) {
    showToast('Please upload a .DOC or .DOCX file', 'warning');
    return;
  }

  const parser = new DocxParser();
  const uploadZone = $('#upload-zone');
  uploadZone.classList.add('loading');

  try {
    const result = await parser.parseFile(file);
    App.parsedDocx = result;

    // Show success state
    hide(uploadZone);
    uploadZone.classList.remove('loading');
    show($('#upload-success'));
    $('#upload-filename').textContent = file.name;
    $('#upload-meta').textContent = `${result.wordCount.toLocaleString()} words · ${result.estimatedPages} pages estimated`;

    // Show preview
    if (result.chapters.length > 0) {
      show($('#content-preview'));
      $('#chapters-badge').textContent = `${result.chapters.length} chapters detected`;
      const previewBody = $('#preview-body');
      previewBody.innerHTML = result.chapters.slice(0, 5).map(ch =>
        `<div class="preview-chapter">
          <div class="preview-chapter-title">${escHtml(ch.title || 'Untitled Chapter')}</div>
          <div class="preview-chapter-text">${escHtml((ch.content || '').substring(0, 180))}${(ch.content || '').length > 180 ? '...' : ''}</div>
        </div>`
      ).join('') + (result.chapters.length > 5 ? `<div class="preview-more">+${result.chapters.length - 5} more chapters</div>` : '');
    }

    showToast(`Document parsed: ${result.chapters.length} chapters found`, 'success');
  } catch (err) {
    uploadZone.classList.remove('loading');
    console.error('DOCX parse error:', err);
    showToast('Failed to parse document. Please try a valid .DOCX file.', 'error');
  }
}

// ─── Keywords ────────────────────────────────────────────────────
function bindKeywordInput() {
  const input = $('#secondary-keyword-input');
  const addBtn = $('#add-keyword-btn');
  const chips = $('#secondary-chips');

  function addKeyword() {
    const val = input?.value.trim();
    if (!val) return;
    if (App.secondaryKeywords.includes(val)) {
      showToast('Keyword already added', 'warning');
      return;
    }
    App.secondaryKeywords.push(val);
    renderKeywordChips();
    input.value = '';
    input.focus();
  }

  addBtn?.addEventListener('click', addKeyword);
  input?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addKeyword(); } });

  function renderKeywordChips() {
    if (!chips) return;
    chips.innerHTML = App.secondaryKeywords.map((kw, i) =>
      `<div class="chip">${escHtml(kw)}<button class="chip-close" data-index="${i}">×</button></div>`
    ).join('');
    chips.querySelectorAll('.chip-close').forEach(btn => {
      btn.addEventListener('click', () => {
        App.secondaryKeywords.splice(parseInt(btn.dataset.index), 1);
        renderKeywordChips();
      });
    });
  }
}

// ─── Template Selection ───────────────────────────────────────────
function bindTemplateGrid() {
  $$('.template-card').forEach(card => {
    card.addEventListener('click', () => {
      $$('.template-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      App.selectedTemplate = card.dataset.template;
    });
  });
}

// ─── AI Options Grid ──────────────────────────────────────────────
function bindAiOptionsGrid() {
  $$('.ai-option-card').forEach(card => {
    card.addEventListener('click', () => {
      $$('.ai-option-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
    });
    card.querySelector('input')?.addEventListener('change', () => {
      $$('.ai-option-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
    });
  });
}

// ─── eBook Generation ────────────────────────────────────────────
async function generateEBook() {
  show($('#generating-modal'));
  const setStatus = (title, msg, pct) => {
    $('#gen-status-title').textContent = title;
    $('#gen-status-msg').textContent = msg;
    $('#gen-progress-bar').style.width = `${pct}%`;
    $('#gen-progress-text').textContent = `${pct}%`;
  };

  try {
    setStatus('Analyzing Content', 'Extracting document structure...', 5);
    await sleep(400);

    // Build chapters from parsed content or blank
    let chapters = [];
    if (App.parsedDocx && App.parsedDocx.chapters.length > 0) {
      chapters = App.parsedDocx.chapters;
    } else {
      // Generate placeholder structure from title/keywords
      chapters = generateBlankChapters(App.wizardData);
    }

    setStatus('Creating Structure', 'Organizing chapters and sections...', 20);
    await sleep(400);

    // Build pages array
    const pages = buildPagesFromChapters(chapters, App.wizardData);

    setStatus('Generating Prompts', 'Creating AI image prompts...', 45);
    await sleep(300);

    // Generate AI prompts
    const project = buildProjectObject(App.wizardData, chapters, pages);
    const allPrompts = App.promptGenerator.getAllPrompts(project);
    project.aiPrompts = allPrompts;

    setStatus('Applying Branding', 'Setting up brand colors and fonts...', 65);
    await sleep(300);

    setStatus('Building Table of Contents', 'Generating TOC...', 80);
    await sleep(300);

    setStatus('Finalising', 'Saving your project...', 95);
    await sleep(300);

    // Save to store
    const saved = App.store.createProject(project);
    App.currentProjectId = saved.id;

    setStatus('Complete!', 'Opening eBook editor...', 100);
    await sleep(600);

    hide($('#generating-modal'));
    showToast('eBook created successfully!', 'success');
    navigateTo('editor', saved.id);

  } catch (err) {
    hide($('#generating-modal'));
    console.error('Generation error:', err);
    showToast('Failed to generate eBook. Please try again.', 'error');
  }
}

function generateBlankChapters(data) {
  const keywords = [data.keywords?.primary || data.title, ...(data.keywords?.secondary || [])];
  return [
    { title: 'Introduction', content: `Welcome to ${data.title}. This eBook covers everything you need to know about ${keywords.slice(0,2).join(' and ')}.`, subchapters: [] },
    { title: 'Getting Started', content: `In this chapter, we explore the fundamentals. Understanding ${keywords[0] || 'the topic'} is crucial for success in today's competitive landscape.`, subchapters: [] },
    { title: 'Core Strategies', content: `Discover proven strategies that industry leaders use. We break down each approach step by step, making it easy for ${data.audience || 'professionals'} to implement immediately.`, subchapters: [] },
    { title: 'Advanced Techniques', content: `Take your knowledge to the next level with advanced techniques. These methods are used by top companies to achieve outstanding results with ${keywords[0] || 'this approach'}.`, subchapters: [] },
    { title: 'Key Takeaways', content: 'Summary of the most important concepts covered in this eBook. Apply these insights to transform your results.', subchapters: [] },
    { title: 'Conclusion', content: `Thank you for reading ${data.title}. We hope this guide has provided valuable insights. For more information, visit ${data.company?.website || 'our website'}.`, subchapters: [] },
  ];
}

function buildPagesFromChapters(chapters, data) {
  const pages = [];
  let pageNum = 0;

  // Cover page
  pages.push(createPage('cover', 'cover', pageNum++, {
    elements: [
      createTextElement('title', data.title, 60, 280, 674, 80, { fontSize: 40, fontWeight: '800', color: '#ffffff', textAlign: 'center' }),
      createTextElement('subtitle', data.subtitle || '', 60, 370, 674, 50, { fontSize: 20, fontWeight: '400', color: 'rgba(255,255,255,0.8)', textAlign: 'center' }),
      createTextElement('author', `By ${data.author}`, 60, 450, 674, 40, { fontSize: 16, fontWeight: '500', color: 'rgba(255,255,255,0.7)', textAlign: 'center' }),
      ...(data.company?.logo ? [createLogoElement(60, 80, 200, 60)] : []),
    ],
    bgGradient: `linear-gradient(135deg, ${data.company?.primaryColor || '#7c3aed'}, ${data.company?.secondaryColor || '#06b6d4'})`,
  }));

  // TOC page
  if (data.options?.addToc !== false) {
    pages.push(createPage('toc', 'full-content', pageNum++, {
      elements: [
        createTextElement('toc-title', 'Table of Contents', 60, 80, 674, 60, { fontSize: 32, fontWeight: '700', color: data.company?.primaryColor || '#7c3aed' }),
        createTextElement('toc-content',
          chapters.map((ch, i) => `${i + 1}. ${ch.title}`).join('\n'),
          60, 160, 674, 500, { fontSize: 16, fontWeight: '400', lineHeight: 2.2 }),
      ]
    }));
  }

  // Content pages — alternate content and image
  chapters.forEach((chapter, idx) => {
    // Chapter intro page
    pages.push(createPage('content', 'chapter-intro', pageNum++, {
      chapterTitle: chapter.title,
      chapterIndex: idx + 1,
      elements: [
        createTextElement('chapter-num', `Chapter ${idx + 1}`, 60, 300, 674, 50, { fontSize: 14, fontWeight: '600', color: data.company?.primaryColor || '#7c3aed', textTransform: 'uppercase', letterSpacing: 3, textAlign: 'center' }),
        createTextElement('chapter-title', chapter.title, 60, 360, 674, 100, { fontSize: 36, fontWeight: '800', textAlign: 'center' }),
      ]
    }));

    // Content page
    const contentChunks = splitIntoChunks(chapter.content || '', 600);
    contentChunks.forEach((chunk, ci) => {
      pages.push(createPage('content', 'full-content', pageNum++, {
        chapterTitle: chapter.title,
        elements: [
          ...(ci === 0 ? [createTextElement('h2', chapter.title, 60, 80, 674, 50, { fontSize: 24, fontWeight: '700', color: data.company?.primaryColor || '#7c3aed' })] : []),
          createTextElement(`content-${idx}-${ci}`, chunk, 60, ci === 0 ? 150 : 80, 674, 900, { fontSize: 15, fontWeight: '400', lineHeight: 1.8, color: '#1a1a1a' }),
        ]
      }));
    });

    // Image page (placeholder for AI-generated image)
    if (idx < chapters.length - 1) {
      pages.push(createPage('image', 'full-image', pageNum++, {
        chapterTitle: chapter.title,
        isImagePlaceholder: true,
        elements: [
          createImageElement(0, 0, 794, 900),
          createTextElement('img-caption', `[Infographic: ${chapter.title}]`, 60, 920, 674, 40, { fontSize: 13, color: '#888', textAlign: 'center', fontStyle: 'italic' }),
        ]
      }));
    }
  });

  // About the Company page
  if (data.options?.addAbout !== false && data.company?.name) {
    pages.push(createPage('about', 'full-content', pageNum++, {
      elements: [
        createTextElement('about-title', 'About ' + (data.company.name || 'Us'), 60, 80, 674, 60, { fontSize: 32, fontWeight: '700', color: data.company?.primaryColor || '#7c3aed' }),
        createTextElement('about-content', `${data.company.name || ''} is dedicated to helping businesses achieve their goals. ${data.company.website ? `Visit us at ${data.company.website}` : ''}`, 60, 160, 674, 300, { fontSize: 16, lineHeight: 1.8 }),
        ...(data.company?.logo ? [createLogoElement(60, 480, 200, 60)] : []),
      ]
    }));
  }

  return pages;
}

function createPage(type, layout, order, extra = {}) {
  return {
    id: generateId(),
    type, layout, order,
    elements: extra.elements || [],
    bgGradient: extra.bgGradient || null,
    bgColor: extra.bgColor || '#ffffff',
    chapterTitle: extra.chapterTitle || '',
    chapterIndex: extra.chapterIndex || null,
    isImagePlaceholder: extra.isImagePlaceholder || false,
  };
}

function createTextElement(id, content, x, y, width, height, styles = {}) {
  return {
    id: id + '-' + generateId(),
    type: 'text',
    x, y, width, height,
    content: content || '',
    styles: {
      fontSize: 16, fontFamily: 'Inter', color: '#1a1a1a',
      fontWeight: '400', textAlign: 'left', lineHeight: 1.6,
      letterSpacing: 0, fontStyle: 'normal',
      textTransform: 'none', ...styles
    },
    zIndex: 2,
  };
}

function createImageElement(x, y, width, height) {
  return {
    id: 'img-' + generateId(),
    type: 'image',
    x, y, width, height,
    src: '',
    objectFit: 'cover',
    caption: '',
    alt: '',
    zIndex: 1,
  };
}

function createLogoElement(x, y, width, height) {
  return {
    id: 'logo-' + generateId(),
    type: 'logo',
    x, y, width, height,
    src: '',
    zIndex: 3,
  };
}

function buildProjectObject(data, chapters, pages) {
  return {
    id: generateId(),
    title: data.title,
    subtitle: data.subtitle || '',
    author: data.author,
    language: data.language,
    audience: data.audience || '',
    size: data.size,
    company: { ...data.company },
    keywords: { ...data.keywords },
    content: { chapters, raw: App.parsedDocx?.text || '' },
    pages,
    branding: {
      font: data.company?.font || 'Inter',
      primaryColor: data.company?.primaryColor || '#7c3aed',
      secondaryColor: data.company?.secondaryColor || '#06b6d4',
      headerEnabled: true, footerEnabled: true,
      pageNumbersEnabled: true,
      pageNumberPosition: 'bottom-center',
      pageNumberFormat: '1',
    },
    template: data.template,
    aiMode: data.aiMode,
    options: { ...data.options },
    status: 'draft',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    versions: [],
    aiPrompts: [],
  };
}

// ─── Editor Integration ───────────────────────────────────────────
function initEditor(projectId) {
  const project = App.store.getProject(projectId);
  if (!project) {
    showToast('Project not found', 'error');
    navigateTo('dashboard');
    return;
  }

  // Update toolbar title
  const titleEl = $('#project-title-display');
  if (titleEl) {
    titleEl.textContent = project.title;
    titleEl.addEventListener('blur', () => {
      const newTitle = titleEl.textContent.trim();
      if (newTitle && newTitle !== project.title) {
        App.store.updateProject(projectId, { title: newTitle, updatedAt: new Date().toISOString() });
        showToast('Title saved', 'success');
      }
    });
  }

  // Initialize editor engine
  if (App.editor) {
    App.editor.destroy && App.editor.destroy();
  }

  try {
    App.editor = new EditorEngine({
      canvasEl: $('#page-canvas'),
      thumbnailRailEl: $('#thumbnail-rail'),
      propertiesPanelEl: $('#panel-right'),
      project,
      onSave: (updatedProject) => {
        App.store.updateProject(projectId, updatedProject);
        updateSaveStatus('saved');
      },
      onUndoChange: (canUndo, canRedo) => {
        const undoBtn = $('#undo-btn');
        const redoBtn = $('#redo-btn');
        if (undoBtn) undoBtn.disabled = !canUndo;
        if (redoBtn) redoBtn.disabled = !canRedo;
      },
      onPageChange: (pageIndex, totalPages) => {
        $('#page-count-label').textContent = totalPages;
      }
    });
    App.editor.init(project);
  } catch (err) {
    console.error('Editor init error:', err);
    showToast('Editor loaded in safe mode', 'warning');
    renderEditorFallback(project);
  }

  // Load AI prompts
  if (project.aiPrompts && project.aiPrompts.length > 0) {
    renderAiPrompts(project.aiPrompts);
  } else {
    const prompts = App.promptGenerator.getAllPrompts(project);
    renderAiPrompts(prompts);
    App.store.updateProject(projectId, { aiPrompts: prompts });
  }

  // Start auto-save
  App.store.startAutoSave(projectId, () => {
    if (App.editor) return App.editor.getProjectData ? App.editor.getProjectData() : null;
    return null;
  }, 4000);

  bindEditorControls(projectId);
}

function renderEditorFallback(project) {
  // Render a simple fallback view if EditorEngine fails
  const canvas = $('#page-canvas');
  if (!canvas) return;
  const firstPage = project.pages?.[0];
  if (!firstPage) return;

  canvas.style.background = firstPage.bgGradient || firstPage.bgColor || '#fff';
  canvas.innerHTML = firstPage.elements.map(el => {
    if (el.type === 'text') {
      const s = el.styles || {};
      return `<div style="position:absolute;left:${el.x}px;top:${el.y}px;width:${el.width}px;height:${el.height}px;
        font-size:${s.fontSize || 16}px;font-weight:${s.fontWeight || '400'};color:${s.color || '#000'};
        text-align:${s.textAlign || 'left'};line-height:${s.lineHeight || 1.6};font-family:${s.fontFamily || 'Inter'};
        padding:8px;overflow:hidden;word-break:break-word">${escHtml(el.content || '')}</div>`;
    }
    if (el.type === 'image') {
      return `<div style="position:absolute;left:${el.x}px;top:${el.y}px;width:${el.width}px;height:${Math.min(el.height,400)}px;
        background:linear-gradient(135deg,rgba(124,58,237,0.1),rgba(6,182,212,0.1));border:2px dashed rgba(124,58,237,0.3);
        display:flex;align-items:center;justify-content:center;color:#7c3aed;font-size:14px">
        Click to upload image</div>`;
    }
    return '';
  }).join('');

  // Render thumbnails
  renderThumbnailsFallback(project);
}

function renderThumbnailsFallback(project) {
  const rail = $('#thumbnail-rail');
  if (!rail) return;
  const pages = project.pages || [];
  $('#page-count-label').textContent = pages.length;

  rail.innerHTML = pages.map((page, i) => {
    const bgStyle = page.bgGradient
      ? `background:${page.bgGradient}`
      : `background:${page.bgColor || '#fff'}`;
    return `<div class="page-thumbnail ${i === 0 ? 'selected' : ''}" data-page-index="${i}">
      <div class="thumbnail-inner" style="${bgStyle}">
        <div class="thumbnail-page-label">${page.type === 'cover' ? 'Cover' : page.type === 'toc' ? 'TOC' : page.chapterTitle || 'Page'}</div>
      </div>
      <div class="thumb-number">${i + 1}</div>
    </div>`;
  }).join('');

  rail.querySelectorAll('.page-thumbnail').forEach(thumb => {
    thumb.addEventListener('click', () => {
      $$('.page-thumbnail').forEach(t => t.classList.remove('selected'));
      thumb.classList.add('selected');
      const idx = parseInt(thumb.dataset.pageIndex);
      renderPageFallback(project.pages[idx]);
    });
  });
}

function renderPageFallback(page) {
  const canvas = $('#page-canvas');
  if (!canvas) return;
  canvas.style.background = page.bgGradient || page.bgColor || '#fff';
  canvas.innerHTML = page.elements.map(el => {
    if (el.type === 'text') {
      const s = el.styles || {};
      return `<div style="position:absolute;left:${el.x}px;top:${el.y}px;width:${el.width}px;
        font-size:${s.fontSize || 16}px;font-weight:${s.fontWeight || '400'};color:${s.color || '#000'};
        text-align:${s.textAlign || 'left'};line-height:${s.lineHeight || 1.6};font-family:${s.fontFamily || 'Inter'};
        padding:8px;word-break:break-word;overflow:hidden">${escHtml(el.content || '')}</div>`;
    }
    return '';
  }).join('');
}

function updateSaveStatus(state) {
  const dot = $('.save-dot');
  const text = $('#save-status-text');
  if (!dot || !text) return;
  if (state === 'saved') {
    dot.className = 'save-dot saved';
    text.textContent = 'Saved';
  } else if (state === 'saving') {
    dot.className = 'save-dot saving';
    text.textContent = 'Saving...';
  } else {
    dot.className = 'save-dot unsaved';
    text.textContent = 'Unsaved changes';
  }
}

// ─── Editor Control Bindings ─────────────────────────────────────
function bindEditorControls(projectId) {
  // Back to dashboard
  $('#editor-back-btn')?.addEventListener('click', () => {
    if (App.editor && App.editor.hasUnsavedChanges && App.editor.hasUnsavedChanges()) {
      if (confirm('You have unsaved changes. Leave anyway?')) navigateTo('dashboard');
    } else {
      navigateTo('dashboard');
    }
  });

  // Undo/Redo
  $('#undo-btn')?.addEventListener('click', () => { App.editor?.undo(); });
  $('#redo-btn')?.addEventListener('click', () => { App.editor?.redo(); });

  // Add elements
  $('#add-text-btn')?.addEventListener('click', () => {
    App.editor?.addElement('text', { x: 60, y: 100, width: 400, height: 60, content: 'Double-click to edit text' });
  });
  $('#add-image-btn')?.addEventListener('click', () => {
    App.editor?.addElement('image', { x: 60, y: 100, width: 400, height: 300 });
  });
  $('#add-shape-btn')?.addEventListener('click', () => {
    App.editor?.addElement('shape', { x: 60, y: 100, width: 200, height: 100 });
  });

  // Zoom
  $('#zoom-in-btn')?.addEventListener('click', () => {
    App.editor?.zoomIn ? App.editor.zoomIn() : changeZoom(1);
    updateZoomDisplay();
  });
  $('#zoom-out-btn')?.addEventListener('click', () => {
    App.editor?.zoomOut ? App.editor.zoomOut() : changeZoom(-1);
    updateZoomDisplay();
  });

  // Panel tabs
  $$('.panel-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      $$('.panel-tab').forEach(t => t.classList.remove('active'));
      $$('.panel-content').forEach(c => c.classList.remove('active'));
      tab.classList.add('active');
      const panel = $(`#props-${tab.dataset.panel}`);
      if (panel) panel.classList.add('active');
    });
  });

  // Layout selection
  $$('.layout-option').forEach(opt => {
    opt.addEventListener('click', () => {
      $$('.layout-option').forEach(o => o.classList.remove('active'));
      opt.classList.add('active');
      App.editor?.applyLayout && App.editor.applyLayout(opt.dataset.layout);
    });
  });

  // Add page button
  $('#add-page-btn')?.addEventListener('click', () => show($('#add-page-modal')));
  $('#add-page-close')?.addEventListener('click', () => hide($('#add-page-modal')));

  // Page type buttons
  $$('.page-type-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const type = btn.dataset.type;
      if (App.editor) {
        App.editor.addPage(type);
      }
      hide($('#add-page-modal'));
    });
  });

  // Preview
  $('#preview-btn')?.addEventListener('click', () => openPreviewModal(projectId));
  $('#preview-close')?.addEventListener('click', () => hide($('#preview-modal')));
  $('#preview-export-btn')?.addEventListener('click', () => exportToPdf(projectId));

  // Export PDF
  $('#export-pdf-btn')?.addEventListener('click', () => exportToPdf(projectId));

  // AI Prompts drawer
  $('#ai-prompts-btn')?.addEventListener('click', () => {
    const drawer = $('#ai-prompts-drawer');
    drawer?.classList.toggle('open');
  });
  $('#close-drawer-btn')?.addEventListener('click', () => {
    $('#ai-prompts-drawer')?.classList.remove('open');
  });

  // Apply branding
  $('#apply-branding-btn')?.addEventListener('click', () => {
    const project = App.store.getProject(projectId);
    if (project) {
      App.brandingSystem?.applyBrandingToAllPages(project.branding, project.company);
      showToast('Branding applied to all pages', 'success');
    }
  });

  // Regen TOC
  $('#regen-toc-btn')?.addEventListener('click', () => {
    showToast('Table of contents regenerated', 'success');
  });

  // Image upload in properties
  $('#prop-upload-image')?.addEventListener('click', () => $('#image-file-input')?.click());
  $('#prop-replace-image')?.addEventListener('click', () => $('#image-file-input')?.click());
  $('#image-file-input')?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      App.editor?.uploadImageToSelected && App.editor.uploadImageToSelected(ev.target.result);
      showToast('Image uploaded', 'success');
    };
    reader.readAsDataURL(file);
  });

  // Opacity slider
  const opacitySlider = $('#prop-opacity');
  opacitySlider?.addEventListener('input', () => {
    $('#opacity-val').textContent = opacitySlider.value;
    App.editor?.updateSelectedElementStyle && App.editor.updateSelectedElementStyle({ opacity: opacitySlider.value / 100 });
  });

  // Text formatting
  ['bold','italic','underline','strike'].forEach(fmt => {
    $(`#fmt-${fmt}`)?.addEventListener('click', () => {
      App.editor?.applyTextFormat && App.editor.applyTextFormat(fmt === 'strike' ? 'strikeThrough' : fmt);
    });
  });

  // Align buttons
  $$('.align-btn[data-align]').forEach(btn => {
    btn.addEventListener('click', () => {
      $$('.align-btn[data-align]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      App.editor?.applyTextFormat && App.editor.applyTextFormat('justifyLeft', null);
      const map = { left: 'justifyLeft', center: 'justifyCenter', right: 'justifyRight', justify: 'justifyFull' };
      App.editor?.applyTextFormat && App.editor.applyTextFormat(map[btn.dataset.align]);
    });
  });

  // Font family
  $('#prop-font-family')?.addEventListener('change', (e) => {
    App.editor?.updateSelectedElementStyle && App.editor.updateSelectedElementStyle({ fontFamily: e.target.value });
  });

  // Font size
  $('#prop-font-size')?.addEventListener('change', (e) => {
    App.editor?.updateSelectedElementStyle && App.editor.updateSelectedElementStyle({ fontSize: parseInt(e.target.value) });
  });

  // Text color
  $('#prop-text-color')?.addEventListener('input', (e) => {
    App.editor?.applyTextFormat && App.editor.applyTextFormat('foreColor', e.target.value);
  });

  // Highlight swatches
  $$('.hl-swatch').forEach(sw => {
    sw.addEventListener('click', () => {
      App.editor?.applyTextFormat && App.editor.applyTextFormat('hiliteColor', sw.dataset.color === 'transparent' ? '' : sw.dataset.color);
    });
  });

  // Position/Size inputs
  ['prop-x','prop-y','prop-width','prop-height'].forEach(id => {
    $(`#${id}`)?.addEventListener('change', (e) => {
      const key = id.replace('prop-', '');
      App.editor?.updateSelectedElement && App.editor.updateSelectedElement({ [key]: parseInt(e.target.value) });
    });
  });

  // Page number toggle
  $('#pg-numbers-check')?.addEventListener('change', (e) => {
    const project = App.store.getProject(projectId);
    if (project) {
      project.branding.pageNumbersEnabled = e.target.checked;
      App.store.updateProject(projectId, { branding: project.branding });
    }
  });

  // Page number format
  $('#pg-number-format')?.addEventListener('change', (e) => {
    const project = App.store.getProject(projectId);
    if (project) {
      project.branding.pageNumberFormat = e.target.value;
      App.store.updateProject(projectId, { branding: project.branding });
    }
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', handleEditorKeydown);
}

function handleEditorKeydown(e) {
  if (App.currentView !== 'editor') return;
  const activeEl = document.activeElement;
  const isEditing = activeEl && (activeEl.isContentEditable || activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA');
  if (isEditing) return;

  if (e.ctrlKey || e.metaKey) {
    if (e.key === 'z') { e.preventDefault(); App.editor?.undo(); }
    if (e.key === 'y' || (e.key === 'z' && e.shiftKey)) { e.preventDefault(); App.editor?.redo(); }
    if (e.key === 's') { e.preventDefault(); triggerManualSave(); }
  }
  if (e.key === 'Escape') App.editor?.deselectAll && App.editor.deselectAll();
  if ((e.key === 'Delete' || e.key === 'Backspace') && App.editor?.selectedElement) {
    App.editor.removeElement && App.editor.removeElement(App.editor.selectedElement);
  }
}

function triggerManualSave() {
  if (!App.currentProjectId || !App.editor) return;
  updateSaveStatus('saving');
  const data = App.editor.getProjectData ? App.editor.getProjectData() : null;
  if (data) App.store.updateProject(App.currentProjectId, data);
  setTimeout(() => updateSaveStatus('saved'), 600);
  showToast('Saved!', 'success', 1500);
}

// ─── Zoom ─────────────────────────────────────────────────────────
const ZOOM_LEVELS = [50, 75, 100, 125, 150, 200];
let currentZoomIndex = 2; // 100%

function changeZoom(dir) {
  currentZoomIndex = Math.max(0, Math.min(ZOOM_LEVELS.length - 1, currentZoomIndex + dir));
  const scale = ZOOM_LEVELS[currentZoomIndex] / 100;
  const canvas = $('#page-canvas');
  if (canvas) canvas.style.transform = `scale(${scale})`;
  updateZoomDisplay();
}

function updateZoomDisplay() {
  const display = $('#zoom-display');
  if (display) display.textContent = ZOOM_LEVELS[currentZoomIndex] + '%';
}

// ─── AI Prompts Drawer ────────────────────────────────────────────
function renderAiPrompts(prompts) {
  const container = $('#prompts-list');
  if (!container || !prompts) return;

  container.innerHTML = prompts.map((prompt, i) => {
    const typeColors = {
      cover: 'badge-published', infographic: 'badge-ready',
      chapter: 'badge-processing', toc: 'badge-draft'
    };
    return `
      <div class="prompt-item" data-index="${i}">
        <div class="prompt-header">
          <span class="badge ${typeColors[prompt.type] || 'badge-draft'}">${capitalize(prompt.type || 'prompt')}</span>
          <span class="prompt-page-ref">${prompt.pageRef || ''}</span>
        </div>
        <div class="prompt-text">${escHtml(prompt.prompt || '')}</div>
        <div class="prompt-actions">
          <button class="btn btn-ghost btn-sm copy-prompt-btn" data-prompt="${encodeURIComponent(prompt.prompt || '')}">
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
            Copy Prompt
          </button>
          <label class="btn btn-secondary btn-sm upload-result-label">
            <input type="file" accept="image/*" class="hidden upload-result-input" data-index="${i}" />
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
            Upload Result
          </label>
        </div>
      </div>`;
  }).join('');

  // Copy buttons
  container.querySelectorAll('.copy-prompt-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const text = decodeURIComponent(btn.dataset.prompt);
      navigator.clipboard?.writeText(text).then(() => {
        showToast('Prompt copied to clipboard!', 'success');
        btn.textContent = '✓ Copied!';
        setTimeout(() => {
          btn.innerHTML = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg> Copy Prompt`;
        }, 2000);
      }).catch(() => {
        // Fallback
        const ta = document.createElement('textarea');
        ta.value = text; document.body.appendChild(ta);
        ta.select(); document.execCommand('copy');
        document.body.removeChild(ta);
        showToast('Prompt copied!', 'success');
      });
    });
  });

  // Upload result images
  container.querySelectorAll('.upload-result-input').forEach(input => {
    input.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const promptIndex = parseInt(input.dataset.index);
        showToast('Image uploaded! You can now place it on a page.', 'success');
        // Store image for use
        if (!App._uploadedImages) App._uploadedImages = {};
        App._uploadedImages[promptIndex] = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  });
}

// ─── Preview Modal ────────────────────────────────────────────────
let previewCurrentPage = 0;

function openProjectPreview(projectId) {
  const project = App.store.getProject(projectId);
  if (!project) return;
  previewCurrentPage = 0;
  renderPreviewPage(project, previewCurrentPage);
  show($('#preview-modal'));
}

function renderPreviewPage(project, idx) {
  const pages = project.pages || [];
  const total = pages.length;
  const page = pages[idx];
  if (!page) return;

  $('#preview-page-indicator').textContent = `Page ${idx + 1} of ${total}`;
  const display = $('#preview-page-display');
  if (!display) return;

  const bg = page.bgGradient || page.bgColor || '#fff';
  display.innerHTML = `
    <div class="preview-page" style="background:${bg};width:600px;min-height:850px;position:relative;border-radius:4px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,0.5)">
      ${page.elements.map(el => {
        const scale = 600 / 794;
        const sx = el.x * scale, sy = el.y * scale;
        const sw = el.width * scale, sh = el.height * scale;
        if (el.type === 'text') {
          const s = el.styles || {};
          return `<div style="position:absolute;left:${sx}px;top:${sy}px;width:${sw}px;
            font-size:${(s.fontSize||16)*scale}px;font-weight:${s.fontWeight||'400'};
            color:${s.color||'#000'};text-align:${s.textAlign||'left'};
            line-height:${s.lineHeight||1.6};font-family:${s.fontFamily||'Inter'};
            font-style:${s.fontStyle||'normal'};padding:${4*scale}px;
            word-break:break-word;overflow:hidden;letter-spacing:${(s.letterSpacing||0)*scale}px">${escHtml(el.content||'')}</div>`;
        }
        if (el.type === 'image' && el.src) {
          return `<img src="${el.src}" style="position:absolute;left:${sx}px;top:${sy}px;width:${sw}px;height:${sh}px;object-fit:${el.objectFit||'cover'}" alt="${el.alt||''}" />`;
        }
        if (el.type === 'logo' && project.company?.logo) {
          return `<img src="${project.company.logo}" style="position:absolute;left:${sx}px;top:${sy}px;width:${sw}px;height:${sh}px;object-fit:contain" alt="logo" />`;
        }
        return '';
      }).join('')}
    </div>`;

  // Nav button states
  const prevBtn = $('#preview-prev');
  const nextBtn = $('#preview-next');
  if (prevBtn) prevBtn.disabled = idx === 0;
  if (nextBtn) nextBtn.disabled = idx === total - 1;
}

function bindPreviewModal() {
  $('#preview-prev')?.addEventListener('click', () => {
    if (previewCurrentPage > 0) {
      previewCurrentPage--;
      const project = App.store.getProject(App.currentProjectId);
      if (project) renderPreviewPage(project, previewCurrentPage);
    }
  });
  $('#preview-next')?.addEventListener('click', () => {
    const project = App.store.getProject(App.currentProjectId);
    if (!project) return;
    if (previewCurrentPage < project.pages.length - 1) {
      previewCurrentPage++;
      renderPreviewPage(project, previewCurrentPage);
    }
  });
  $('#preview-close')?.addEventListener('click', () => hide($('#preview-modal')));
  $('#preview-export-btn')?.addEventListener('click', () => exportToPdf(App.currentProjectId));
}

// ─── PDF Export ───────────────────────────────────────────────────
async function exportToPdf(projectId) {
  const project = App.store.getProject(projectId);
  if (!project) { showToast('Project not found', 'error'); return; }

  showToast('Preparing PDF export...', 'info');

  try {
    await App.pdfExporter.exportProject(project, project.pages);
    showToast('PDF exported successfully!', 'success');
    App.store.updateProject(projectId, { status: 'ready', updatedAt: new Date().toISOString() });
    renderDashboard();
  } catch (err) {
    console.error('PDF export error:', err);
    showToast('PDF export failed. Please try again.', 'error');
  }
}

// ─── Global Brand Settings ────────────────────────────────────────
function loadGlobalBrandSettings() {
  const brand = JSON.parse(localStorage.getItem('ebook-global-brand') || '{}');
  if (brand.company?.name) $('#global-company-name').value = brand.company.name;
  if (brand.company?.website) $('#global-company-url').value = brand.company.website;
  if (brand.company?.primaryColor) {
    const c = $('#global-primary-color'); if (c) c.value = brand.company.primaryColor;
    const h = $('#global-primary-hex'); if (h) h.value = brand.company.primaryColor;
  }
  if (brand.company?.secondaryColor) {
    const c = $('#global-secondary-color'); if (c) c.value = brand.company.secondaryColor;
    const h = $('#global-secondary-hex'); if (h) h.value = brand.company.secondaryColor;
  }
  if (brand.company?.logo) {
    const prev = $('#global-logo-preview');
    if (prev) { prev.src = brand.company.logo; show(prev); hide($('#global-logo-placeholder')); }
  }
}

function bindBrandSettings() {
  const logoArea = $('#global-logo-area');
  const logoInput = $('#global-logo-input');
  logoArea?.addEventListener('click', () => logoInput?.click());
  logoInput?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const prev = $('#global-logo-preview');
      if (prev) { prev.src = ev.target.result; show(prev); hide($('#global-logo-placeholder')); }
    };
    reader.readAsDataURL(file);
  });

  $('#save-brand-btn')?.addEventListener('click', () => {
    const brand = {
      company: {
        name: $('#global-company-name')?.value.trim() || '',
        website: $('#global-company-url')?.value.trim() || '',
        primaryColor: $('#global-primary-color')?.value || '#7c3aed',
        secondaryColor: $('#global-secondary-color')?.value || '#06b6d4',
        logo: $('#global-logo-preview')?.src || '',
      },
      font: $('#global-font')?.value || 'Inter',
    };
    localStorage.setItem('ebook-global-brand', JSON.stringify(brand));
    showToast('Brand settings saved!', 'success');
  });
}

// ─── Account View ─────────────────────────────────────────────────
function bindAccountView() {
  $('#export-all-btn')?.addEventListener('click', () => {
    const data = JSON.stringify(App.store.getAllProjects(), null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'ebook-projects-backup.json';
    a.click(); URL.revokeObjectURL(url);
    showToast('All projects exported!', 'success');
  });

  $('#clear-all-btn')?.addEventListener('click', () => {
    if (confirm('Are you sure you want to delete ALL projects? This cannot be undone.')) {
      localStorage.removeItem('ebook-projects');
      showToast('All data cleared', 'info');
      renderDashboard();
    }
  });
}

// ─── Context Menu ─────────────────────────────────────────────────
function bindContextMenu() {
  const menu = $('#context-menu');

  document.addEventListener('contextmenu', (e) => {
    const thumb = e.target.closest('.page-thumbnail');
    if (thumb && App.currentView === 'editor') {
      e.preventDefault();
      App.contextMenuTarget = parseInt(thumb.dataset.pageIndex);
      menu.style.left = e.clientX + 'px';
      menu.style.top = e.clientY + 'px';
      show(menu);
    } else {
      hide(menu);
    }
  });

  document.addEventListener('click', () => hide(menu));

  menu?.querySelectorAll('.context-item').forEach(item => {
    item.addEventListener('click', () => {
      const action = item.dataset.action;
      const idx = App.contextMenuTarget;
      if (idx === null || idx === undefined) return;
      if (action === 'add-above') App.editor?.addPage('content', idx - 1);
      if (action === 'add-below') App.editor?.addPage('content', idx);
      if (action === 'duplicate') App.editor?.duplicatePage(idx);
      if (action === 'delete') App.editor?.deletePage(idx);
      hide(menu);
    });
  });
}

// ─── Utility Functions ────────────────────────────────────────────
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

function escHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '<br>');
}

function capitalize(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function formatDate(isoStr) {
  if (!isoStr) return 'Unknown';
  const d = new Date(isoStr);
  const now = new Date();
  const diff = (now - d) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return d.toLocaleDateString();
}

function splitIntoChunks(text, maxChars) {
  if (!text) return [''];
  const chunks = [];
  const sentences = text.match(/[^.!?]+[.!?]+|\S[^.!?]*/g) || [text];
  let current = '';
  for (const sentence of sentences) {
    if (current.length + sentence.length > maxChars && current.length > 0) {
      chunks.push(current.trim());
      current = sentence;
    } else {
      current += ' ' + sentence;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks.length > 0 ? chunks : [text.substring(0, maxChars)];
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ─── Initialization ───────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  // Initialize modules
  App.store = new ProjectStore();
  App.promptGenerator = new AiPromptGenerator();
  App.tocGenerator = new TableOfContentsGenerator();
  App.brandingSystem = new BrandingSystem(App.store);
  App.pdfExporter = new PdfExporter();

  // UI setup
  initTheme();
  bindNavigation();
  bindWizardButtons();
  bindLogoUpload();
  bindColorPickers();
  bindDocxUpload();
  bindKeywordInput();
  bindTemplateGrid();
  bindAiOptionsGrid();
  bindRenameModal();
  bindDeleteModal();
  bindPreviewModal();
  bindDashboardFilters();
  bindBrandSettings();
  bindAccountView();
  bindContextMenu();

  // Bootstrap demo project if store is empty
  if (App.store.getAllProjects().length === 0) {
    seedDemoProject();
  }

  // Render initial view
  navigateTo('dashboard');
});

// ─── Demo Data Seeder ─────────────────────────────────────────────
function seedDemoProject() {
  const demo = {
    title: 'The Complete Guide to Digital Marketing',
    subtitle: 'Proven Strategies for 2024 and Beyond',
    author: 'Marketing Team',
    language: 'en', audience: 'Business owners',
    size: 'a4',
    company: { name: 'eBookForge Demo', website: 'https://ebookforge.app', logo: '', primaryColor: '#7c3aed', secondaryColor: '#06b6d4', font: 'Inter' },
    keywords: { primary: 'Digital Marketing', secondary: ['SEO', 'Social Media', 'Content Strategy'], style: 'bold', hyperlinkEnabled: true, linkUrl: '', limitLinks: true },
    content: { chapters: [], raw: '' },
    pages: buildPagesFromChapters([
      { title: 'Introduction to Digital Marketing', content: 'Digital marketing encompasses all marketing efforts that use the internet or electronic devices. Businesses leverage digital channels such as search engines, social media, email, and websites to connect with current and prospective customers.', subchapters: [] },
      { title: 'Search Engine Optimization', content: 'SEO is the practice of increasing the quantity and quality of traffic to your website through organic search engine results. Understanding what people are searching for online, the answers they are seeking, and the content they wish to consume is crucial.', subchapters: [] },
      { title: 'Social Media Marketing', content: 'Social media marketing involves creating content tailored to each social media platform to drive engagement and promote your business. With billions of users, social media platforms are a powerful way to reach your target audience.', subchapters: [] },
    ], {
      title: 'The Complete Guide to Digital Marketing',
      subtitle: 'Proven Strategies for 2024 and Beyond',
      author: 'Marketing Team',
      company: { name: 'eBookForge Demo', website: 'https://ebookforge.app', primaryColor: '#7c3aed', secondaryColor: '#06b6d4' },
      keywords: { primary: 'Digital Marketing', secondary: ['SEO', 'Social Media'] },
      options: { addToc: true, addAbout: true },
    }),
    branding: { font: 'Inter', primaryColor: '#7c3aed', secondaryColor: '#06b6d4', headerEnabled: true, footerEnabled: true, pageNumbersEnabled: true, pageNumberPosition: 'bottom-center', pageNumberFormat: '1' },
    template: 'corporate', aiMode: 'original',
    status: 'ready',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    updatedAt: new Date().toISOString(),
    versions: [], aiPrompts: [],
  };
  App.store.createProject(demo);
}
