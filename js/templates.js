/* ==========================================================================
   Smart CV Builder — templates.js
   Turns CV state into the final HTML markup shown in the live preview
   and used for PDF export. Every template shares the same section
   renderers but arranges/styles them very differently.
   ========================================================================== */

const Templates = (() => {
  const { escapeHTML, textToSafeHTML, linesToSafeList, dateRange } = Utils;

  /* ---------------------------- section renderers ---------------------------- */

  function initials(name) {
    if (!name) return 'CV';
    return name.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  }

  function photoBlock(state, extraClass = '') {
    const { photo, fullName } = state.personal;
    if (!state.settings.showPhoto || state.settings.atsMode) return '';
    const cls = `cv-photo${extraClass ? ' ' + extraClass : ''}`;
    if (photo) {
      return `<img class="${cls}" src="${photo}" alt="${escapeHTML(fullName || 'Profile photo')}">`;
    }
    return `<div class="${cls} cv-photo--fallback">${escapeHTML(initials(fullName))}</div>`;
  }

  function contactList(state, extraClass = '') {
    const p = state.personal;
    const items = [
      p.email && { icon: '✉', text: p.email },
      p.phone && { icon: '☎', text: p.phone },
      p.location && { icon: '📍', text: p.location },
      p.linkedin && { icon: 'in', text: p.linkedin },
      p.github && { icon: '⌥', text: p.github },
      p.portfolio && { icon: '🔗', text: p.portfolio }
    ].filter(Boolean);
    if (!items.length) return '';
    const showIcons = state.settings.showIcons && !state.settings.atsMode && state.settings.template !== 'minimal';
    const cls = `cv-contact${extraClass ? ' ' + extraClass : ''}`;
    return `<ul class="${cls}">${items.map(i =>
      `<li>${showIcons ? `<span class="cv-contact__icon">${i.icon}</span>` : ''}<span>${escapeHTML(i.text)}</span></li>`
    ).join('')}</ul>`;
  }

  function summarySection(state) {
    if (!state.summary) return '';
    return sectionWrap('summary', 'Professional Summary', `<p class="cv-summary-text">${textToSafeHTML(state.summary)}</p>`);
  }

  function experienceSection(state) {
    if (!state.experience.length) return '';
    const items = state.experience.map(e => `
      <div class="cv-item">
        <div class="cv-item__head">
          <div>
            <div class="cv-item__title">${escapeHTML(e.title)}</div>
            <div class="cv-item__sub">${escapeHTML(e.company)}${e.location ? ' · ' + escapeHTML(e.location) : ''}</div>
          </div>
          <div class="cv-item__date">${dateRange(e.start, e.end, e.current)}</div>
        </div>
        ${linesToSafeList(e.responsibilities)}
        ${e.achievements ? `<div class="cv-item__achieve"><strong>Key achievements:</strong> ${textToSafeHTML(e.achievements)}</div>` : ''}
      </div>`).join('');
    return sectionWrap('experience', 'Work Experience', items);
  }

  function internshipsSection(state) {
    if (!state.internships.length) return '';
    const items = state.internships.map(i => `
      <div class="cv-item">
        <div class="cv-item__head">
          <div>
            <div class="cv-item__title">${escapeHTML(i.position)}</div>
            <div class="cv-item__sub">${escapeHTML(i.organization)}${i.location ? ' · ' + escapeHTML(i.location) : ''}</div>
          </div>
          <div class="cv-item__date">${dateRange(i.start, i.end, false)}</div>
        </div>
        ${i.description ? `<p class="cv-item__desc">${textToSafeHTML(i.description)}</p>` : ''}
        ${linesToSafeList(i.responsibilities)}
      </div>`).join('');
    return sectionWrap('internships', 'Internships', items);
  }

  function educationSection(state) {
    if (!state.education.length) return '';
    const items = state.education.map(e => {
      const title = e.degree || e.level || '';
      const levelSuffix = (e.degree && e.level) ? ` <span class="cv-item__type">— ${escapeHTML(e.level)}</span>` : '';
      return `
      <div class="cv-item">
        <div class="cv-item__head">
          <div>
            <div class="cv-item__title">${escapeHTML(title)}${levelSuffix}</div>
            <div class="cv-item__sub">${escapeHTML(e.institution)}${e.location ? ' · ' + escapeHTML(e.location) : ''}${e.grade ? ' · ' + escapeHTML(e.grade) : ''}</div>
          </div>
          <div class="cv-item__date">${dateRange(e.start, e.end, false)}</div>
        </div>
        ${e.description ? `<p class="cv-item__desc">${textToSafeHTML(e.description)}</p>` : ''}
      </div>`;
    }).join('');
    return sectionWrap('education', 'Education', items);
  }

  function skillsSection(state, barsAllowed = true) {
    if (!state.skills.length) return '';
    const levelPct = { Beginner: 30, Intermediate: 55, Advanced: 78, Expert: 95 };
    const useBars = barsAllowed && state.settings.showSkillBars && !state.settings.atsMode;
    const items = state.skills.map(s => useBars ? `
      <div class="cv-skill">
        <div class="cv-skill__row"><span>${escapeHTML(s.name)}</span><span class="cv-skill__level">${escapeHTML(s.level)}</span></div>
        <div class="cv-skill__bar"><div class="cv-skill__fill" style="width:${levelPct[s.level] || 50}%"></div></div>
      </div>` : `<li class="cv-tag">${escapeHTML(s.name)}${s.level ? ` <span class="cv-tag__meta">(${escapeHTML(s.level)})</span>` : ''}</li>`
    ).join('');
    return sectionWrap('skills', 'Skills', useBars ? items : `<ul class="cv-tags">${items}</ul>`);
  }

  function projectsSection(state) {
    if (!state.projects.length) return '';
    const items = state.projects.map(p => `
      <div class="cv-item">
        <div class="cv-item__head">
          <div>
            <div class="cv-item__title">${escapeHTML(p.name)}${p.type ? ` <span class="cv-item__type">— ${escapeHTML(p.type)}</span>` : ''}</div>
            ${p.tech ? `<div class="cv-item__sub">${escapeHTML(p.tech)}</div>` : ''}
          </div>
          <div class="cv-item__date">${dateRange(p.start, p.end, false)}</div>
        </div>
        ${p.description ? `<p class="cv-item__desc">${textToSafeHTML(p.description)}</p>` : ''}
        ${(p.url || p.github) ? `<div class="cv-item__links">${p.url ? escapeHTML(p.url) : ''}${p.url && p.github ? ' · ' : ''}${p.github ? escapeHTML(p.github) : ''}</div>` : ''}
      </div>`).join('');
    return sectionWrap('projects', 'Projects', items);
  }

  function certificationsSection(state) {
    if (!state.certifications.length) return '';
    const items = state.certifications.map(c => `
      <div class="cv-item">
        <div class="cv-item__head">
          <div>
            <div class="cv-item__title">${escapeHTML(c.name)}</div>
            <div class="cv-item__sub">${escapeHTML(c.org)}${c.credentialId ? ' · ID: ' + escapeHTML(c.credentialId) : ''}</div>
          </div>
          <div class="cv-item__date">${Utils.formatMonthYear(c.issueDate)}${c.expiryDate ? ' – ' + Utils.formatMonthYear(c.expiryDate) : ''}</div>
        </div>
      </div>`).join('');
    return sectionWrap('certifications', 'Certifications', items);
  }

  function achievementsSection(state) {
    if (!state.achievements.length) return '';
    const items = state.achievements.map(a => `
      <div class="cv-item">
        <div class="cv-item__head">
          <div>
            <div class="cv-item__title">${escapeHTML(a.title)}</div>
            ${a.org ? `<div class="cv-item__sub">${escapeHTML(a.org)}</div>` : ''}
          </div>
          <div class="cv-item__date">${Utils.formatMonthYear(a.date)}</div>
        </div>
        ${a.description ? `<p class="cv-item__desc">${textToSafeHTML(a.description)}</p>` : ''}
      </div>`).join('');
    return sectionWrap('achievements', 'Achievements', items);
  }

  function languagesSection(state) {
    if (!state.languages.length) return '';
    const items = state.languages.map(l =>
      `<li class="cv-tag">${escapeHTML(l.name)} <span class="cv-tag__meta">— ${escapeHTML(l.proficiency)}</span></li>`
    ).join('');
    return sectionWrap('languages', 'Languages', `<ul class="cv-tags">${items}</ul>`);
  }

  function interestsSection(state) {
    if (!state.interests.length) return '';
    const items = state.interests.map(i => `<li class="cv-tag">${escapeHTML(i)}</li>`).join('');
    return sectionWrap('interests', 'Interests', `<ul class="cv-tags">${items}</ul>`);
  }

  function referencesSection(state) {
    if (!state.includeReferences || !state.references.length) return '';
    const items = state.references.map(r => `
      <div class="cv-item">
        <div class="cv-item__title">${escapeHTML(r.name)}</div>
        <div class="cv-item__sub">${escapeHTML(r.position)}${r.organization ? ' · ' + escapeHTML(r.organization) : ''}</div>
        <div class="cv-item__sub">${[r.email, r.phone].filter(Boolean).map(escapeHTML).join(' · ')}</div>
      </div>`).join('');
    return sectionWrap('references', 'References', items);
  }

  function sectionWrap(id, title, innerHTML) {
    return `<section class="cv-section" data-section="${id}"><h2 class="cv-section__title">${escapeHTML(title)}</h2>${innerHTML}</section>`;
  }

  const SECTION_RENDERERS = {
    summary: summarySection,
    experience: experienceSection,
    internships: internshipsSection,
    education: educationSection,
    skills: skillsSection,
    projects: projectsSection,
    certifications: certificationsSection,
    achievements: achievementsSection,
    languages: languagesSection,
    interests: interestsSection,
    references: referencesSection
  };

  /** Build the ordered, visibility-filtered list of body section HTML blocks. */
  function orderedSections(state, exclude = []) {
    return state.sectionOrder
      .filter(id => !state.hiddenSections.includes(id) && !exclude.includes(id))
      .map(id => (SECTION_RENDERERS[id] ? SECTION_RENDERERS[id](state) : ''))
      .filter(Boolean)
      .join('');
  }

  /* ---------------------------- header renderers ---------------------------- */

  function headerBlock(state) {
    const p = state.personal;
    return `
      <div class="cv-header__text">
        <h1 class="cv-name">${escapeHTML(p.fullName || 'Your Name')}</h1>
        ${p.title ? `<div class="cv-title">${escapeHTML(p.title)}</div>` : ''}
      </div>`;
  }

  /* ---------------------------- templates ---------------------------- */

  function renderModern(state) {
    // Sidebar (photo, contact, skills, languages, interests) + main content.
    const sidebarExtras = ['skills', 'languages', 'interests', 'certifications']
      .filter(id => state.sectionOrder.includes(id));
    const mainExclude = sidebarExtras;
    return `
      <div class="cv cv--modern">
        <aside class="cv-sidebar">
          ${photoBlock(state)}
          <h1 class="cv-name cv-name--side">${escapeHTML(state.personal.fullName || 'Your Name')}</h1>
          ${state.personal.title ? `<div class="cv-title cv-title--side">${escapeHTML(state.personal.title)}</div>` : ''}
          ${contactList(state)}
          ${sidebarExtras.map(id => state.hiddenSections.includes(id) ? '' : SECTION_RENDERERS[id](state)).join('')}
        </aside>
        <main class="cv-main">
          ${orderedSections(state, sidebarExtras)}
        </main>
      </div>`;
  }

  function renderExecutive(state) {
    return `
      <div class="cv cv--executive">
        <header class="cv-exec-header">
          ${photoBlock(state, 'cv-photo--exec')}
          ${headerBlock(state)}
        </header>
        <div class="cv-exec-contact">${contactList(state)}</div>
        <div class="cv-exec-body">
          ${orderedSections(state)}
        </div>
      </div>`;
  }

  function renderMinimal(state) {
    // Single column, ATS-friendly, no icons/photo/colors beyond headings.
    return `
      <div class="cv cv--minimal">
        <header class="cv-min-header">
          <h1 class="cv-name">${escapeHTML(state.personal.fullName || 'Your Name')}</h1>
          ${state.personal.title ? `<div class="cv-title">${escapeHTML(state.personal.title)}</div>` : ''}
          ${contactList(state, 'cv-contact--inline')}
        </header>
        <div class="cv-min-body">
          ${orderedSections(state)}
        </div>
      </div>`;
  }

  function renderCreative(state) {
    const sidebarExtras = ['skills', 'languages', 'interests']
      .filter(id => state.sectionOrder.includes(id));
    return `
      <div class="cv cv--creative">
        <header class="cv-creative-header">
          ${photoBlock(state, 'cv-photo--creative')}
          <div>
            <h1 class="cv-name">${escapeHTML(state.personal.fullName || 'Your Name')}</h1>
            ${state.personal.title ? `<div class="cv-title">${escapeHTML(state.personal.title)}</div>` : ''}
            ${contactList(state)}
          </div>
        </header>
        <div class="cv-creative-body">
          <main class="cv-main">${orderedSections(state, sidebarExtras)}</main>
          <aside class="cv-sidebar cv-sidebar--creative">
            ${sidebarExtras.map(id => state.hiddenSections.includes(id) ? '' : SECTION_RENDERERS[id](state)).join('')}
          </aside>
        </div>
      </div>`;
  }

  const TEMPLATES = {
    modern:     { name: 'Modern Professional', description: 'Clean two-column layout with a sidebar for contact, skills and languages.', render: renderModern },
    executive:  { name: 'Executive',            description: 'Elegant, corporate single-column layout with a strong header band.', render: renderExecutive },
    minimal:    { name: 'Minimal (ATS)',        description: 'Simple single-column, ATS-friendly layout with no graphics.', render: renderMinimal },
    creative:   { name: 'Creative',              description: 'Modern layout with a colorful header band and accent sidebar.', render: renderCreative }
  };

  function render(state) {
    const tpl = TEMPLATES[state.settings.template] || TEMPLATES.modern;
    return tpl.render(state);
  }

  return { TEMPLATES, render };
})();
