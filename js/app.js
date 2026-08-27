/* ==========================================================================
   Smart CV Builder — app.js
   Wires together state, forms, the live preview, and all toolbar actions.
   ========================================================================== */

(() => {
  const { escapeHTML, uid, debounce, isValidEmail, isValidPhone, toast, confirmDialog } = Utils;

  /* ---------------------------------------------------------------------- */
  /* State                                                                   */
  /* ---------------------------------------------------------------------- */

  let state = CVData.load() || CVData.emptyState();
  let currentStepIndex = 0;
  let zoomLevel = 100;

  const STEPS = [
    { id: 'personal',       label: 'Personal Information', render: renderPersonalStep },
    { id: 'summary',        label: 'Professional Summary', render: renderSummaryStep },
    { id: 'education',      label: 'Education',            render: () => listStep('education', 'Education', educationFields) },
    { id: 'experience',     label: 'Work Experience',      render: () => listStep('experience', 'Experience', experienceFields) },
    { id: 'internships',    label: 'Internships',          render: () => listStep('internships', 'Internship', internshipFields) },
    { id: 'skills',         label: 'Skills',                render: () => listStep('skills', 'Skill', skillFields, true) },
    { id: 'projects',       label: 'Projects',              render: () => listStep('projects', 'Project', projectFields) },
    { id: 'certifications', label: 'Certifications',        render: () => listStep('certifications', 'Certification', certificationFields) },
    { id: 'achievements',   label: 'Achievements',          render: () => listStep('achievements', 'Achievement', achievementFields) },
    { id: 'languages',      label: 'Languages',             render: () => listStep('languages', 'Language', languageFields, true) },
    { id: 'interests',      label: 'Interests',             render: renderInterestsStep },
    { id: 'references',     label: 'References',            render: renderReferencesStep }
  ];

  const ITEM_FACTORIES = {
    education:      () => ({ id: uid('edu'),  level: '', degree: '', institution: '', location: '', start: '', end: '', grade: '', description: '' }),
    experience:     () => ({ id: uid('exp'),  title: '', company: '', location: '', start: '', end: '', current: false, responsibilities: '', achievements: '' }),
    internships:    () => ({ id: uid('int'),  position: '', organization: '', location: '', start: '', end: '', description: '', responsibilities: '' }),
    skills:         () => ({ id: uid('skl'),  name: '', level: 'Intermediate' }),
    projects:       () => ({ id: uid('prj'),  name: '', type: '', description: '', tech: '', url: '', github: '', start: '', end: '' }),
    certifications: () => ({ id: uid('cert'), name: '', org: '', issueDate: '', expiryDate: '', credentialId: '', credentialUrl: '' }),
    achievements:   () => ({ id: uid('ach'),  title: '', org: '', date: '', description: '' }),
    languages:      () => ({ id: uid('lang'), name: '', proficiency: 'Professional' }),
    references:     () => ({ id: uid('ref'),  name: '', position: '', organization: '', email: '', phone: '' }),
    interests:      () => ''
  };

  const COLOR_PRESETS = [
    { name: 'Navy Blue',        primary: '#1d3557', secondary: '#e9c46a' },
    { name: 'Royal Blue',       primary: '#1e40af', secondary: '#93c5fd' },
    { name: 'Emerald Green',    primary: '#10603f', secondary: '#95d5b2' },
    { name: 'Purple',           primary: '#5b21b6', secondary: '#c4b5fd' },
    { name: 'Burgundy',         primary: '#7f1d3a', secondary: '#e8b4bc' },
    { name: 'Orange',           primary: '#c2410c', secondary: '#fdba74' },
    { name: 'Teal',             primary: '#0f766e', secondary: '#99f6e4' },
    { name: 'Black & White',    primary: '#111111', secondary: '#9ca3af' },
    { name: 'Professional Gray',primary: '#374151', secondary: '#d1d5db' }
  ];

  /* ---------------------------------------------------------------------- */
  /* DOM references                                                         */
  /* ---------------------------------------------------------------------- */

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const landing = $('#landing');
  const appEl = $('#app');
  const stepperEl = $('#stepper');
  const stepFormEl = $('#stepForm');
  const stepLabelEl = $('#stepLabel');
  const previewEl = $('#cvPreview');
  const previewViewport = $('#previewViewport');
  const progressFill = $('#progressFill');
  const progressLabel = $('#progressLabel');

  /* ---------------------------------------------------------------------- */
  /* Path get/set helpers (shared dot-path binding for all form fields)      */
  /* ---------------------------------------------------------------------- */

  function getPath(obj, path) {
    return path.split('.').reduce((o, k) => (o === undefined || o === null ? undefined : o[k]), obj);
  }
  function setPath(obj, path, value) {
    const keys = path.split('.');
    let o = obj;
    for (let i = 0; i < keys.length - 1; i++) o = o[keys[i]];
    o[keys[keys.length - 1]] = value;
  }

  /* ---------------------------------------------------------------------- */
  /* Field builder helpers                                                   */
  /* ---------------------------------------------------------------------- */

  function field(label, path, value, opts = {}) {
    const { type = 'text', full = false, placeholder = '' } = opts;
    return `<div class="form-field${full ? ' form-field--full' : ''}">
      <label>${escapeHTML(label)}</label>
      <input type="${type}" data-path="${path}" value="${escapeHTML(value || '')}" placeholder="${escapeHTML(placeholder)}">
    </div>`;
  }

  function textareaField(label, path, value, placeholder = '') {
    return `<div class="form-field form-field--full">
      <label>${escapeHTML(label)}</label>
      <textarea data-path="${path}" rows="3" placeholder="${escapeHTML(placeholder)}">${escapeHTML(value || '')}</textarea>
    </div>`;
  }

  function selectField(label, path, value, options) {
    return `<div class="form-field">
      <label>${escapeHTML(label)}</label>
      <select data-path="${path}">
        ${options.map(o => `<option value="${escapeHTML(o)}" ${o === value ? 'selected' : ''}>${escapeHTML(o)}</option>`).join('')}
      </select>
    </div>`;
  }

  function checkboxField(label, path, checked) {
    return `<label class="toggle toggle--inline">
      <input type="checkbox" data-path="${path}" ${checked ? 'checked' : ''}><span>${escapeHTML(label)}</span>
    </label>`;
  }

  function itemCardControls(index, total) {
    return `<div class="item-card__controls">
      <button type="button" data-action="move-up" ${index === 0 ? 'disabled' : ''} title="Move up">↑</button>
      <button type="button" data-action="move-down" ${index === total - 1 ? 'disabled' : ''} title="Move down">↓</button>
      <button type="button" data-action="remove-item" class="danger" title="Delete">🗑</button>
    </div>`;
  }

  /* ---------------------------------------------------------------------- */
  /* Generic list-step renderer (education, experience, skills, etc.)        */
  /* ---------------------------------------------------------------------- */

  function listStep(listName, itemLabel, fieldsFn, compact = false) {
    const items = state[listName];
    const cards = items.map((item, i) => `
      <div class="item-card${compact ? ' item-card--compact' : ''}" data-list="${listName}" data-index="${i}">
        <div class="item-card__body">${fieldsFn(listName, i, item)}</div>
        ${itemCardControls(i, items.length)}
      </div>`).join('');
    const empty = `<p class="empty-hint">No ${itemLabel.toLowerCase()} added yet. Click "+ Add ${itemLabel}" to get started.</p>`;
    return `
      <div class="list-step">
        ${items.length ? cards : empty}
        <button type="button" class="btn btn--ghost btn--add" data-action="add-item" data-list="${listName}">+ Add ${itemLabel}</button>
      </div>`;
  }

  function educationLevelField(path, value) {
    const options = [
      { value: '', label: 'Select level…' },
      { value: 'Matric', label: 'Matric' },
      { value: 'FSc', label: 'FSc / Intermediate' },
      { value: 'University Level', label: 'University Level (Bachelor\u2019s or higher)' },
      { value: 'Diploma', label: 'Diploma' },
      { value: 'Other', label: 'Other' }
    ];
    return `<div class="form-field">
      <label>Education level</label>
      <select data-path="${path}">
        ${options.map(o => `<option value="${escapeHTML(o.value)}" ${o.value === (value || '') ? 'selected' : ''}>${escapeHTML(o.label)}</option>`).join('')}
      </select>
    </div>`;
  }

  function educationFields(list, i, item) {
    const p = `${list}.${i}.`;
    return educationLevelField(p + 'level', item.level)
      + field('Degree / Exam title', p + 'degree', item.degree, { placeholder: 'BS Software Engineering' })
      + field('Institution', p + 'institution', item.institution)
      + field('Location', p + 'location', item.location)
      + field('Start date', p + 'start', item.start, { type: 'month' })
      + field('End date', p + 'end', item.end, { type: 'month' })
      + field('Grade / GPA', p + 'grade', item.grade)
      + textareaField('Description', p + 'description', item.description, 'Relevant coursework, honors, activities…');
  }

  function experienceFields(list, i, item) {
    const p = `${list}.${i}.`;
    return field('Job title', p + 'title', item.title)
      + field('Company', p + 'company', item.company)
      + field('Location', p + 'location', item.location)
      + field('Start date', p + 'start', item.start, { type: 'month' })
      + field('End date', p + 'end', item.end, { type: 'month' })
      + checkboxField('Currently working here', p + 'current', item.current)
      + textareaField('Responsibilities', p + 'responsibilities', item.responsibilities, 'One responsibility per line — shown as bullet points.')
      + textareaField('Key achievements', p + 'achievements', item.achievements, 'What impact did you have?');
  }

  function internshipFields(list, i, item) {
    const p = `${list}.${i}.`;
    return field('Position', p + 'position', item.position)
      + field('Organization', p + 'organization', item.organization)
      + field('Location', p + 'location', item.location)
      + field('Start date', p + 'start', item.start, { type: 'month' })
      + field('End date', p + 'end', item.end, { type: 'month' })
      + textareaField('Description', p + 'description', item.description)
      + textareaField('Responsibilities', p + 'responsibilities', item.responsibilities, 'One per line — shown as bullet points.');
  }

  function skillFields(list, i, item) {
    const p = `${list}.${i}.`;
    return field('Skill', p + 'name', item.name, { placeholder: 'JavaScript' })
      + selectField('Proficiency', p + 'level', item.level, ['Beginner', 'Intermediate', 'Advanced', 'Expert']);
  }

  function projectFields(list, i, item) {
    const p = `${list}.${i}.`;
    return field('Project name', p + 'name', item.name)
      + field('Project type', p + 'type', item.type, { placeholder: 'Web App, Mobile App…' })
      + field('Technologies used', p + 'tech', item.tech, { placeholder: 'React, Node.js, MongoDB' })
      + field('Project URL', p + 'url', item.url)
      + field('GitHub URL', p + 'github', item.github)
      + field('Start date', p + 'start', item.start, { type: 'month' })
      + field('End date', p + 'end', item.end, { type: 'month' })
      + textareaField('Description', p + 'description', item.description, 'What did you build and why does it matter?');
  }

  function certificationFields(list, i, item) {
    const p = `${list}.${i}.`;
    return field('Certification name', p + 'name', item.name)
      + field('Issuing organization', p + 'org', item.org)
      + field('Issue date', p + 'issueDate', item.issueDate, { type: 'month' })
      + field('Expiry date', p + 'expiryDate', item.expiryDate, { type: 'month' })
      + field('Credential ID', p + 'credentialId', item.credentialId)
      + field('Credential URL', p + 'credentialUrl', item.credentialUrl);
  }

  function achievementFields(list, i, item) {
    const p = `${list}.${i}.`;
    return field('Achievement title', p + 'title', item.title)
      + field('Organization', p + 'org', item.org)
      + field('Date', p + 'date', item.date, { type: 'month' })
      + textareaField('Description', p + 'description', item.description);
  }

  function languageFields(list, i, item) {
    const p = `${list}.${i}.`;
    return field('Language', p + 'name', item.name, { placeholder: 'English' })
      + selectField('Proficiency', p + 'proficiency', item.proficiency, ['Native', 'Fluent', 'Professional', 'Intermediate', 'Basic']);
  }

  /* ---------------------------------------------------------------------- */
  /* Special steps                                                          */
  /* ---------------------------------------------------------------------- */

  function renderPersonalStep() {
    const p = state.personal;
    return `
      <div class="photo-upload" id="photoDropzone">
        ${p.photo
          ? `<img class="photo-upload__preview" src="${p.photo}" alt="Profile photo preview">`
          : `<div class="photo-upload__placeholder">📷<br>Drag &amp; drop a photo<br>or click to browse</div>`}
        <input type="file" id="photoInput" accept="image/jpeg,image/png,image/webp" hidden>
        <div class="photo-upload__actions">
          <button type="button" class="btn btn--ghost btn--sm" id="photoBrowseBtn">${p.photo ? 'Replace photo' : 'Upload photo'}</button>
          ${p.photo ? `<button type="button" class="btn btn--ghost btn--sm" id="photoRemoveBtn">Remove</button>` : ''}
        </div>
        <p class="field-hint">JPG, PNG or WEBP. Automatically resized to fit your CV.</p>
      </div>
      <div class="form-grid">
        ${field('Full name *', 'personal.fullName', p.fullName, { placeholder: 'Alex Johnson' })}
        ${field('Professional title', 'personal.title', p.title, { placeholder: 'Software Engineer' })}
        ${field('Email', 'personal.email', p.email, { type: 'email', placeholder: 'you@example.com' })}
        ${field('Phone', 'personal.phone', p.phone, { placeholder: '+1 555 123 4567' })}
        ${field('Location', 'personal.location', p.location, { placeholder: 'City, Country' })}
        ${field('Date of birth', 'personal.dob', p.dob, { type: 'date' })}
        ${field('Nationality', 'personal.nationality', p.nationality)}
        ${field('LinkedIn', 'personal.linkedin', p.linkedin, { placeholder: 'linkedin.com/in/you' })}
        ${field('GitHub', 'personal.github', p.github, { placeholder: 'github.com/you' })}
        ${field('Portfolio website', 'personal.portfolio', p.portfolio)}
      </div>`;
  }

  function renderSummaryStep() {
    return `<div class="form-grid">
      ${textareaField('Professional summary', 'summary', state.summary,
        'Write a brief professional summary describing your experience, strengths, career goals, and professional expertise.')}
    </div>`;
  }

  function renderInterestsStep() {
    const items = state.interests;
    const rows = items.map((val, i) => `
      <div class="item-card item-card--compact" data-list="interests" data-index="${i}">
        <div class="item-card__body">${field('Interest', `interests.${i}`, val, { placeholder: 'Photography' })}</div>
        ${itemCardControls(i, items.length)}
      </div>`).join('');
    const empty = `<p class="empty-hint">No interests added yet.</p>`;
    return `<div class="list-step">
      ${items.length ? rows : empty}
      <button type="button" class="btn btn--ghost btn--add" data-action="add-item" data-list="interests">+ Add interest</button>
    </div>`;
  }

  function renderReferencesStep() {
    const items = state.references;
    const cards = items.map((item, i) => {
      const p = `references.${i}.`;
      return `<div class="item-card" data-list="references" data-index="${i}">
        <div class="item-card__body">
          ${field('Full name', p + 'name', item.name)}
          ${field('Position', p + 'position', item.position)}
          ${field('Organization', p + 'organization', item.organization)}
          ${field('Email', p + 'email', item.email, { type: 'email' })}
          ${field('Phone', p + 'phone', item.phone)}
        </div>
        ${itemCardControls(i, items.length)}
      </div>`;
    }).join('');
    const empty = `<p class="empty-hint">No references added yet.</p>`;
    return `
      ${checkboxField("Include references on my CV", 'includeReferences', state.includeReferences)}
      <div class="list-step" style="margin-top:12px">
        ${items.length ? cards : empty}
        <button type="button" class="btn btn--ghost btn--add" data-action="add-item" data-list="references">+ Add reference</button>
      </div>`;
  }

  /* ---------------------------------------------------------------------- */
  /* Stepper / step navigation                                              */
  /* ---------------------------------------------------------------------- */

  function renderStepper() {
    stepperEl.innerHTML = STEPS.map((s, i) => `
      <button type="button" class="stepper__item${i === currentStepIndex ? ' is-active' : ''}${i < currentStepIndex ? ' is-done' : ''}" data-step-index="${i}">
        <span class="stepper__num">${i + 1}</span><span class="stepper__label">${escapeHTML(s.label)}</span>
      </button>`).join('');
  }

  function renderStepForm() {
    const step = STEPS[currentStepIndex];
    stepFormEl.innerHTML = `<h2 class="panel-title">${escapeHTML(step.label)}</h2>${step.render()}`;
    stepLabelEl.textContent = `Step ${currentStepIndex + 1} of ${STEPS.length}`;
    $('#prevStepBtn').disabled = currentStepIndex === 0;
    $('#nextStepBtn').textContent = currentStepIndex === STEPS.length - 1 ? 'Finish ✓' : 'Next →';
  }

  function goToStep(index) {
    currentStepIndex = Math.max(0, Math.min(STEPS.length - 1, index));
    renderStepper();
    renderStepForm();
    stepFormEl.scrollTop = 0;
  }

  /* ---------------------------------------------------------------------- */
  /* Live preview                                                            */
  /* ---------------------------------------------------------------------- */

  function applyPreviewStyles() {
    const s = state.settings;
    previewEl.style.setProperty('--cv-primary', s.primaryColor);
    previewEl.style.setProperty('--cv-secondary', s.secondaryColor);
    previewEl.style.setProperty('--cv-font', s.font);
    const sizeMap = { small: '13.5px', medium: '15px', large: '16.5px' };
    previewEl.style.setProperty('--cv-font-size', sizeMap[s.fontSize] || sizeMap.medium);
    const spacingMap = { compact: '0.7', normal: '1', relaxed: '1.35' };
    previewEl.style.setProperty('--cv-spacing', spacingMap[s.spacing] || '1');
    previewEl.classList.toggle('cv-page--ats', !!s.atsMode);
  }

  function renderPreview() {
    try {
      previewEl.innerHTML = Templates.render(state);
    } catch (e) {
      console.error('Preview render failed:', e);
      previewEl.innerHTML = `<p class="empty-hint">Could not render preview. Check the console for details.</p>`;
    }
    applyPreviewStyles();
    updateProgress();
  }

  /* ---------------------------------------------------------------------- */
  /* Progress indicator                                                      */
  /* ---------------------------------------------------------------------- */

  function updateProgress() {
    const checks = [
      !!state.personal.fullName,
      !!(state.personal.email || state.personal.phone),
      !!state.summary,
      state.education.length > 0,
      state.experience.length > 0,
      state.skills.length > 0,
      state.projects.length > 0 || state.certifications.length > 0,
      state.languages.length > 0 || state.interests.length > 0
    ];
    const pct = Math.round((checks.filter(Boolean).length / checks.length) * 100);
    progressFill.style.width = pct + '%';
    progressLabel.textContent = `${pct}% complete`;
  }

  /* ---------------------------------------------------------------------- */
  /* Templates tab                                                          */
  /* ---------------------------------------------------------------------- */

  function templateThumb(key, tpl) {
    // A real, scaled-down render of the template so the card shows an
    // accurate preview rather than a generic placeholder.
    const sampleForThumb = (state.personal.fullName ? state : CVData.sampleState());
    const thumbState = CVData.deepMerge(sampleForThumb, { settings: { template: key } });
    let html = '';
    try { html = Templates.render(thumbState); } catch (e) { html = ''; }
    return `
      <div class="tpl-card${state.settings.template === key ? ' is-selected' : ''}" data-template="${key}">
        <div class="tpl-card__thumb">
          <div class="tpl-card__thumb-inner cv-page" style="--cv-primary:${thumbState.settings.primaryColor};--cv-secondary:${thumbState.settings.secondaryColor};--cv-font:${thumbState.settings.font}">${html}</div>
        </div>
        <div class="tpl-card__info">
          <h3>${escapeHTML(tpl.name)}</h3>
          <p>${escapeHTML(tpl.description)}</p>
          <button type="button" class="btn btn--primary btn--sm" data-action="use-template" data-template="${key}">
            ${state.settings.template === key ? 'Selected ✓' : 'Use template'}
          </button>
        </div>
      </div>`;
  }

  function renderTemplateGrids() {
    const html = Object.entries(Templates.TEMPLATES).map(([key, tpl]) => templateThumb(key, tpl)).join('');
    $('#builderTemplateGrid').innerHTML = html;
    $('#landingTemplateGrid').innerHTML = html;
  }

  function selectTemplate(key) {
    state.settings.template = key;
    persist();
    renderPreview();
    renderTemplateGrids();
  }

  /* ---------------------------------------------------------------------- */
  /* Design tab                                                              */
  /* ---------------------------------------------------------------------- */

  function renderColorPresets() {
    $('#colorPresets').innerHTML = COLOR_PRESETS.map(c => `
      <button type="button" class="swatch${state.settings.primaryColor === c.primary ? ' is-selected' : ''}"
        data-primary="${c.primary}" data-secondary="${c.secondary}" title="${escapeHTML(c.name)}"
        style="background:${c.primary}"></button>`).join('');
  }

  function syncDesignPanel() {
    const s = state.settings;
    $('#primaryColorInput').value = s.primaryColor;
    $('#secondaryColorInput').value = s.secondaryColor;
    $('#fontSelect').value = s.font;
    $('#fontSizeSelect').value = s.fontSize;
    $('#spacingSelect').value = s.spacing;
    $('#showPhotoToggle').checked = s.showPhoto;
    $('#showIconsToggle').checked = s.showIcons;
    $('#showSkillBarsToggle').checked = s.showSkillBars;
    $('#showReferencesToggle').checked = state.includeReferences;
    $('#atsModeToggle').checked = s.atsMode;
    renderColorPresets();
  }

  /* ---------------------------------------------------------------------- */
  /* Sections tab                                                            */
  /* ---------------------------------------------------------------------- */

  let dragIndex = null;

  function renderSectionManager() {
    const el = $('#sectionManager');
    el.innerHTML = state.sectionOrder.map((id, i) => {
      const hidden = state.hiddenSections.includes(id);
      return `<li class="section-manager__item" draggable="true" data-index="${i}" data-id="${id}">
        <span class="drag-handle">☰</span>
        <span class="section-manager__label">${escapeHTML(CVData.SECTION_LABELS[id] || id)}</span>
        <button type="button" class="icon-btn" data-action="toggle-visibility" data-id="${id}" title="${hidden ? 'Show section' : 'Hide section'}">${hidden ? '🚫' : '👁'}</button>
      </li>`;
    }).join('');
  }

  function initSectionDragDrop() {
    const el = $('#sectionManager');
    el.addEventListener('dragstart', e => {
      const li = e.target.closest('.section-manager__item');
      if (!li) return;
      dragIndex = +li.dataset.index;
      e.dataTransfer.effectAllowed = 'move';
    });
    el.addEventListener('dragover', e => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
    });
    el.addEventListener('drop', e => {
      e.preventDefault();
      const li = e.target.closest('.section-manager__item');
      if (!li || dragIndex === null) return;
      const dropIndex = +li.dataset.index;
      if (dropIndex === dragIndex) return;
      const arr = state.sectionOrder;
      const [moved] = arr.splice(dragIndex, 1);
      arr.splice(dropIndex, 0, moved);
      dragIndex = null;
      persist();
      renderSectionManager();
      renderPreview();
    });
  }

  /* ---------------------------------------------------------------------- */
  /* Persistence                                                             */
  /* ---------------------------------------------------------------------- */

  const persist = debounce(() => CVData.save(state), 400);

  /* ---------------------------------------------------------------------- */
  /* Photo upload                                                            */
  /* ---------------------------------------------------------------------- */

  async function handlePhotoFile(file) {
    if (!file) return;
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      toast('Please upload a JPG, PNG or WEBP image.', 'error');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast('Image is too large. Please choose a file under 8MB.', 'error');
      return;
    }
    try {
      const dataUrl = await Utils.readFileAsDataURL(file);
      const resized = await Utils.resizeImage(dataUrl);
      state.personal.photo = resized;
      persist();
      renderStepForm();
      renderPreview();
      toast('Photo uploaded.');
    } catch (e) {
      toast('Could not process that image.', 'error');
    }
  }

  /* ---------------------------------------------------------------------- */
  /* Global event delegation                                                 */
  /* ---------------------------------------------------------------------- */

  function bindFormInputs(container) {
    container.addEventListener('input', e => {
      const t = e.target;
      if (t.matches('[data-path]')) {
        const value = t.type === 'checkbox' ? t.checked : t.value;
        setPath(state, t.dataset.path, value);
        persist();
        renderPreview();
      }
    });
    container.addEventListener('change', e => {
      const t = e.target;
      if (t.matches('select[data-path]')) {
        setPath(state, t.dataset.path, t.value);
        persist();
        renderPreview();
      }
    });
    container.addEventListener('click', e => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      if (action === 'add-item') {
        const list = btn.dataset.list;
        const factory = ITEM_FACTORIES[list];
        if (factory) {
          state[list].push(factory());
          persist();
          renderStepForm();
          renderPreview();
        }
      } else if (action === 'remove-item') {
        const card = btn.closest('[data-list]');
        const list = card.dataset.list;
        const index = +card.dataset.index;
        if (confirmDialog('Delete this item?')) {
          state[list].splice(index, 1);
          persist();
          renderStepForm();
          renderPreview();
        }
      } else if (action === 'move-up' || action === 'move-down') {
        const card = btn.closest('[data-list]');
        const list = card.dataset.list;
        const index = +card.dataset.index;
        const target = action === 'move-up' ? index - 1 : index + 1;
        if (target < 0 || target >= state[list].length) return;
        const arr = state[list];
        [arr[index], arr[target]] = [arr[target], arr[index]];
        persist();
        renderStepForm();
        renderPreview();
      }
    });
  }

  function initPhotoDropzone() {
    stepFormEl.addEventListener('click', e => {
      if (e.target.id === 'photoBrowseBtn' || e.target.closest('#photoDropzone') && e.target.id === 'photoDropzone') {
        const input = $('#photoInput');
        if (input) input.click();
      }
      if (e.target.id === 'photoRemoveBtn') {
        state.personal.photo = '';
        persist();
        renderStepForm();
        renderPreview();
        toast('Photo removed.');
      }
    });
    stepFormEl.addEventListener('change', e => {
      if (e.target.id === 'photoInput') {
        handlePhotoFile(e.target.files[0]);
      }
    });
    stepFormEl.addEventListener('dragover', e => {
      if (e.target.closest('#photoDropzone')) { e.preventDefault(); e.target.closest('#photoDropzone').classList.add('is-dragover'); }
    });
    stepFormEl.addEventListener('dragleave', e => {
      const dz = e.target.closest('#photoDropzone');
      if (dz) dz.classList.remove('is-dragover');
    });
    stepFormEl.addEventListener('drop', e => {
      const dz = e.target.closest('#photoDropzone');
      if (dz) {
        e.preventDefault();
        dz.classList.remove('is-dragover');
        if (e.dataTransfer.files[0]) handlePhotoFile(e.dataTransfer.files[0]);
      }
    });
  }

  /* ---------------------------------------------------------------------- */
  /* Tabs                                                                    */
  /* ---------------------------------------------------------------------- */

  function switchTab(name) {
    $$('.app-tab').forEach(t => t.classList.toggle('is-active', t.dataset.tab === name));
    $$('.tab-panel').forEach(p => p.classList.toggle('is-active', p.dataset.panel === name));
  }

  /* ---------------------------------------------------------------------- */
  /* Zoom                                                                    */
  /* ---------------------------------------------------------------------- */

  function applyZoom() {
    previewEl.style.transform = `scale(${zoomLevel / 100})`;
    $('#zoomLabel').textContent = `${zoomLevel}%`;
  }

  function fitZoom() {
    const available = previewViewport.clientWidth - 48;
    const natural = 794; // A4 width in px at 96dpi
    zoomLevel = Math.max(40, Math.min(150, Math.round((available / natural) * 100)));
    applyZoom();
  }

  /* ---------------------------------------------------------------------- */
  /* Validation + PDF/print                                                  */
  /* ---------------------------------------------------------------------- */

  function validateForExport() {
    if (!state.personal.fullName || !state.personal.fullName.trim()) {
      toast('Please add your full name before downloading.', 'error');
      switchTab('content');
      goToStep(0);
      return false;
    }
    if (!state.personal.email && !state.personal.phone) {
      toast('Please add an email or phone number.', 'error');
      switchTab('content');
      goToStep(0);
      return false;
    }
    if (state.personal.email && !isValidEmail(state.personal.email)) {
      toast('That email address doesn\u2019t look right.', 'error');
      switchTab('content');
      goToStep(0);
      return false;
    }
    if (state.personal.phone && !isValidPhone(state.personal.phone)) {
      toast('That phone number doesn\u2019t look right.', 'error');
      switchTab('content');
      goToStep(0);
      return false;
    }
    return true;
  }

  async function handleDownload() {
    if (!validateForExport()) return;
    const btn = $('#downloadBtn');
    const original = btn.textContent;
    btn.textContent = 'Generating…';
    btn.disabled = true;
    try {
      const filenameName = (state.personal.fullName || 'CV').replace(/[^a-z0-9]+/gi, '_');
      await PdfExport.generate(previewEl, `${filenameName}_CV.pdf`);
      toast('CV downloaded as PDF.');
    } catch (e) {
      console.error(e);
      toast(e.message || 'Could not generate the PDF.', 'error');
    } finally {
      btn.textContent = original;
      btn.disabled = false;
    }
  }

  /* ---------------------------------------------------------------------- */
  /* Data tab actions                                                        */
  /* ---------------------------------------------------------------------- */

  function refreshEverything() {
    renderStepper();
    renderStepForm();
    renderTemplateGrids();
    syncDesignPanel();
    renderSectionManager();
    renderPreview();
  }

  function loadSample() {
    if (state.personal.fullName || state.experience.length || state.education.length) {
      if (!confirmDialog('This will replace your current CV content with sample data. Continue?')) return;
    }
    state = CVData.deepMerge(CVData.sampleState(), { settings: state.settings, sectionOrder: state.sectionOrder, hiddenSections: state.hiddenSections });
    CVData.save(state);
    refreshEverything();
    toast('Sample CV loaded — replace it with your own details.');
  }

  function exportData() {
    Utils.download('smart-cv-builder-data.json', JSON.stringify(state, null, 2));
    toast('Data exported.');
  }

  function importData(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        state = CVData.deepMerge(CVData.emptyState(), parsed);
        CVData.save(state);
        refreshEverything();
        toast('Data imported successfully.');
      } catch (e) {
        toast('That file could not be read. Please choose a valid export.', 'error');
      }
    };
    reader.onerror = () => toast('Could not read that file.', 'error');
    reader.readAsText(file);
  }

  function clearAll() {
    if (!confirmDialog('This will permanently delete all your CV data from this browser. Continue?')) return;
    state = CVData.emptyState();
    CVData.clear();
    currentStepIndex = 0;
    refreshEverything();
    toast('All data cleared.');
  }

  /* ---------------------------------------------------------------------- */
  /* Dark mode                                                               */
  /* ---------------------------------------------------------------------- */

  function applyDarkMode() {
    document.body.classList.toggle('dark', !!state.settings.darkMode);
    $('#darkModeToggle').textContent = state.settings.darkMode ? '☀️' : '🌙';
  }

  /* ---------------------------------------------------------------------- */
  /* Init                                                                    */
  /* ---------------------------------------------------------------------- */

  function openApp() {
    landing.classList.add('hidden');
    appEl.classList.remove('hidden');
    refreshEverything();
    requestAnimationFrame(fitZoom);
  }

  function init() {
    applyDarkMode();

    // Landing page buttons
    $('#navCreateBtn').addEventListener('click', openApp);
    $('#heroCreateBtn').addEventListener('click', openApp);
    $('#heroTemplatesBtn').addEventListener('click', () => document.getElementById('templates').scrollIntoView({ behavior: 'smooth' }));
    $('#backToLandingBtn').addEventListener('click', () => {
      appEl.classList.add('hidden');
      landing.classList.remove('hidden');
    });

    // Tabs
    $$('.app-tab').forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));

    // Stepper + step nav
    stepperEl.addEventListener('click', e => {
      const btn = e.target.closest('[data-step-index]');
      if (btn) goToStep(+btn.dataset.stepIndex);
    });
    $('#prevStepBtn').addEventListener('click', () => goToStep(currentStepIndex - 1));
    $('#nextStepBtn').addEventListener('click', () => {
      if (currentStepIndex < STEPS.length - 1) goToStep(currentStepIndex + 1);
      else { switchTab('templates'); toast('Nice work! Now pick a template.'); }
    });

    // Form bindings (delegated once on the whole editor)
    bindFormInputs(stepFormEl);
    initPhotoDropzone();

    // Templates tab
    document.addEventListener('click', e => {
      const btn = e.target.closest('[data-action="use-template"]') || e.target.closest('.tpl-card');
      if (btn) {
        const key = btn.dataset.template || btn.closest('[data-template]')?.dataset.template;
        if (key) selectTemplate(key);
      }
    });

    // Design tab
    $('#colorPresets').addEventListener('click', e => {
      const sw = e.target.closest('.swatch');
      if (!sw) return;
      state.settings.primaryColor = sw.dataset.primary;
      state.settings.secondaryColor = sw.dataset.secondary;
      persist(); syncDesignPanel(); renderPreview();
    });
    $('#primaryColorInput').addEventListener('input', e => { state.settings.primaryColor = e.target.value; persist(); renderPreview(); });
    $('#secondaryColorInput').addEventListener('input', e => { state.settings.secondaryColor = e.target.value; persist(); renderPreview(); });
    $('#fontSelect').addEventListener('change', e => { state.settings.font = e.target.value; persist(); renderPreview(); });
    $('#fontSizeSelect').addEventListener('change', e => { state.settings.fontSize = e.target.value; persist(); renderPreview(); });
    $('#spacingSelect').addEventListener('change', e => { state.settings.spacing = e.target.value; persist(); renderPreview(); });
    $('#showPhotoToggle').addEventListener('change', e => { state.settings.showPhoto = e.target.checked; persist(); renderPreview(); });
    $('#showIconsToggle').addEventListener('change', e => { state.settings.showIcons = e.target.checked; persist(); renderPreview(); });
    $('#showSkillBarsToggle').addEventListener('change', e => { state.settings.showSkillBars = e.target.checked; persist(); renderPreview(); });
    $('#showReferencesToggle').addEventListener('change', e => { state.includeReferences = e.target.checked; persist(); renderPreview(); });
    $('#atsModeToggle').addEventListener('change', e => { state.settings.atsMode = e.target.checked; persist(); renderPreview(); });

    // Sections tab
    initSectionDragDrop();
    $('#sectionManager').addEventListener('click', e => {
      const btn = e.target.closest('[data-action="toggle-visibility"]');
      if (!btn) return;
      const id = btn.dataset.id;
      const idx = state.hiddenSections.indexOf(id);
      if (idx === -1) state.hiddenSections.push(id); else state.hiddenSections.splice(idx, 1);
      persist();
      renderSectionManager();
      renderPreview();
    });

    // Data tab
    $('#loadSampleBtn').addEventListener('click', loadSample);
    $('#exportBtn').addEventListener('click', exportData);
    $('#importInput').addEventListener('change', e => { if (e.target.files[0]) importData(e.target.files[0]); });
    $('#clearAllBtn').addEventListener('click', clearAll);

    // Header actions
    $('#saveBtn').addEventListener('click', () => { CVData.save(state); toast('CV saved.'); });
    $('#printBtn').addEventListener('click', () => PdfExport.print(previewEl));
    $('#downloadBtn').addEventListener('click', handleDownload);
    $('#darkModeToggle').addEventListener('click', () => {
      state.settings.darkMode = !state.settings.darkMode;
      persist();
      applyDarkMode();
    });

    // Zoom
    $('#zoomInBtn').addEventListener('click', () => { zoomLevel = Math.min(150, zoomLevel + 10); applyZoom(); });
    $('#zoomOutBtn').addEventListener('click', () => { zoomLevel = Math.max(40, zoomLevel - 10); applyZoom(); });
    $('#zoomFitBtn').addEventListener('click', fitZoom);
    window.addEventListener('resize', debounce(fitZoom, 200));

    renderTemplateGrids();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
