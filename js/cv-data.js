/* ==========================================================================
   Smart CV Builder — cv-data.js
   The CV data model, defaults, sample/demo data, and localStorage helpers.
   ========================================================================== */

const CVData = (() => {

  const STORAGE_KEY = 'smartCvBuilder.data.v1';

  const SECTION_LABELS = {
    personal:       'Personal Information',
    summary:        'Professional Summary',
    experience:     'Work Experience',
    education:      'Education',
    internships:    'Internships',
    skills:         'Skills',
    projects:       'Projects',
    certifications: 'Certifications',
    achievements:   'Achievements',
    languages:      'Languages',
    interests:      'Interests',
    references:     'References'
  };

  const DEFAULT_SECTION_ORDER = [
    'summary', 'experience', 'education', 'internships', 'skills',
    'projects', 'certifications', 'achievements', 'languages',
    'interests', 'references'
  ];

  function emptyState() {
    return {
      personal: {
        fullName: '', title: '', email: '', phone: '', location: '',
        dob: '', nationality: '', linkedin: '', github: '', portfolio: '',
        photo: ''
      },
      summary: '',
      education: [],
      experience: [],
      internships: [],
      skills: [],
      projects: [],
      certifications: [],
      achievements: [],
      languages: [],
      interests: [],
      references: [],
      includeReferences: true,
      settings: {
        template: 'modern',
        primaryColor: '#1d3557',
        secondaryColor: '#e9c46a',
        font: "'Inter', sans-serif",
        fontSize: 'medium',
        spacing: 'normal',
        showPhoto: true,
        showIcons: true,
        showSkillBars: true,
        atsMode: false,
        darkMode: false
      },
      sectionOrder: [...DEFAULT_SECTION_ORDER],
      hiddenSections: []
    };
  }

  function sampleState() {
    const s = emptyState();
    s.personal = {
      fullName: 'Alex Johnson',
      title: 'Software Engineer',
      email: 'alex.johnson@example.com',
      phone: '+1 (555) 123-4567',
      location: 'Austin, TX',
      dob: '',
      nationality: 'American',
      linkedin: 'linkedin.com/in/alexjohnson',
      github: 'github.com/alexjohnson',
      portfolio: 'alexjohnson.dev',
      photo: ''
    };
    s.summary = 'Sample data — Software Engineer with hands-on experience building web applications end to end. Comfortable across the stack, focused on clean code, and enjoys turning ambiguous requirements into working software.';
    s.education = [{
      id: Utils.uid('edu'), level: 'University Level', degree: 'Bachelor of Science in Software Engineering',
      institution: 'Sample State University', location: 'Austin, TX',
      start: '2019-08', end: '2023-05', grade: '3.7 GPA',
      description: 'Sample data — relevant coursework in data structures, algorithms, and distributed systems.'
    }];
    s.experience = [{
      id: Utils.uid('exp'), title: 'Software Engineering Intern', company: 'Sample Tech Co.',
      location: 'Austin, TX', start: '2022-06', end: '2022-08', current: false,
      responsibilities: 'Sample data — built internal tooling used by the support team.\nSample data — collaborated with senior engineers on a customer-facing dashboard.',
      achievements: 'Sample data — reduced a recurring manual task from 2 hours to 10 minutes.'
    }];
    s.internships = [];
    s.skills = [
      { id: Utils.uid('skl'), name: 'JavaScript', level: 'Advanced' },
      { id: Utils.uid('skl'), name: 'Python', level: 'Advanced' },
      { id: Utils.uid('skl'), name: 'HTML & CSS', level: 'Expert' },
      { id: Utils.uid('skl'), name: 'SQL', level: 'Intermediate' },
      { id: Utils.uid('skl'), name: 'Communication', level: 'Advanced' }
    ];
    s.projects = [
      { id: Utils.uid('prj'), name: 'Student Management System', type: 'Web App',
        description: 'Sample data — a CRUD application for tracking student records and grades.',
        tech: 'React, Node.js, MongoDB', url: '', github: 'github.com/alexjohnson/student-mgmt',
        start: '2022-01', end: '2022-04' },
      { id: Utils.uid('prj'), name: 'Portfolio Website', type: 'Personal Site',
        description: 'Sample data — a personal site showcasing projects and writing.',
        tech: 'HTML, CSS, JavaScript', url: 'alexjohnson.dev', github: '',
        start: '2021-09', end: '2021-10' }
    ];
    s.certifications = [{
      id: Utils.uid('cert'), name: 'Sample Cloud Practitioner Certificate',
      org: 'Sample Cloud Academy', issueDate: '2023-02', expiryDate: '2026-02',
      credentialId: 'SAMPLE-1234', credentialUrl: ''
    }];
    s.achievements = [{
      id: Utils.uid('ach'), title: 'Sample Hackathon — 2nd Place', org: 'Sample University Hackathon',
      date: '2022-11', description: 'Sample data — built a working prototype in 24 hours with a team of four.'
    }];
    s.languages = [
      { id: Utils.uid('lang'), name: 'English', proficiency: 'Native' },
      { id: Utils.uid('lang'), name: 'Spanish', proficiency: 'Professional' }
    ];
    s.interests = ['Photography', 'Chess', 'Open source', 'Hiking'];
    s.references = [{
      id: Utils.uid('ref'), name: 'Sample Referee', position: 'Engineering Manager',
      organization: 'Sample Tech Co.', email: 'referee@example.com', phone: '+1 (555) 987-6543'
    }];
    s.includeReferences = true;
    return s;
  }

  function save(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      console.error('Save failed:', e);
      return false;
    }
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      // Merge onto a fresh default so new fields added later never break old saves.
      return deepMerge(emptyState(), parsed);
    } catch (e) {
      console.error('Corrupted saved data, ignoring it:', e);
      return null;
    }
  }

  function clear() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      return true;
    } catch (e) {
      return false;
    }
  }

  function deepMerge(base, incoming) {
    if (!incoming || typeof incoming !== 'object') return base;
    const out = Array.isArray(base) ? [...base] : { ...base };
    for (const key of Object.keys(incoming)) {
      const bVal = base ? base[key] : undefined;
      const iVal = incoming[key];
      if (Array.isArray(iVal)) {
        out[key] = iVal;
      } else if (iVal && typeof iVal === 'object' && bVal && typeof bVal === 'object') {
        out[key] = deepMerge(bVal, iVal);
      } else if (iVal !== undefined) {
        out[key] = iVal;
      }
    }
    return out;
  }

  return {
    STORAGE_KEY, SECTION_LABELS, DEFAULT_SECTION_ORDER,
    emptyState, sampleState, save, load, clear, deepMerge
  };
})();
