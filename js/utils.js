/* ==========================================================================
   Smart CV Builder — utils.js
   Small, dependency-free helper functions used across the app.
   ========================================================================== */

const Utils = (() => {

  /** Generate a short unique id (good enough for client-side list keys). */
  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }

  /**
   * Escape a string for safe insertion into HTML.
   * Every piece of user-entered text must pass through this before
   * being placed into innerHTML anywhere in the app.
   */
  function escapeHTML(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Turn plain text with line breaks into safe HTML paragraphs / line breaks.
   * Used for multi-line fields like descriptions and responsibilities.
   */
  function textToSafeHTML(str) {
    if (!str) return '';
    return escapeHTML(str).replace(/\n/g, '<br>');
  }

  /** Convert a textarea's bullet-per-line content into a safe <ul>. */
  function linesToSafeList(str) {
    if (!str) return '';
    const lines = String(str).split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) return '';
    return `<ul>${lines.map(l => `<li>${escapeHTML(l)}</li>`).join('')}</ul>`;
  }

  function debounce(fn, wait = 250) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), wait);
    };
  }

  function isValidEmail(email) {
    if (!email) return false;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  }

  function isValidPhone(phone) {
    if (!phone) return false;
    // Accepts international formats: +, digits, spaces, dashes, parens
    return /^[+()0-9\s-]{6,20}$/.test(phone.trim());
  }

  /** Format a "YYYY-MM" (month input) or "YYYY-MM-DD" value into "Mon YYYY". */
  function formatMonthYear(value) {
    if (!value) return '';
    const parts = String(value).split('-');
    if (parts.length < 2) return escapeHTML(value);
    const [y, m] = parts;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const idx = parseInt(m, 10) - 1;
    if (idx < 0 || idx > 11 || !y) return escapeHTML(value);
    return `${months[idx]} ${y}`;
  }

  function dateRange(start, end, current) {
    const s = formatMonthYear(start);
    const e = current ? 'Present' : formatMonthYear(end);
    if (!s && !e) return '';
    if (!e) return s;
    return `${s} — ${e}`;
  }

  function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Could not read file.'));
      reader.readAsDataURL(file);
    });
  }

  /** Resize/compress an image (data URL) so it never breaks CV layout or PDF size. */
  function resizeImage(dataUrl, maxSize = 600, quality = 0.86) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > height && width > maxSize) {
          height = Math.round(height * (maxSize / width));
          width = maxSize;
        } else if (height >= width && height > maxSize) {
          width = Math.round(width * (maxSize / height));
          height = maxSize;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.src = dataUrl;
    });
  }

  function download(filename, content, mime = 'application/json') {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  let toastTimer;
  function toast(message, type = 'success') {
    let el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.className = `toast toast--${type} toast--show`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('toast--show'), 2800);
  }

  function confirmDialog(message) {
    // Native confirm is the most robust cross-browser way to block for a
    // yes/no answer without adding a modal focus-trap system for this.
    return window.confirm(message);
  }

  return {
    uid, escapeHTML, textToSafeHTML, linesToSafeList, debounce,
    isValidEmail, isValidPhone, formatMonthYear, dateRange,
    readFileAsDataURL, resizeImage, download, toast, confirmDialog
  };
})();
