/* ==========================================================================
   Smart CV Builder — pdf.js
   Converts the live A4 preview into a downloadable, multi-page PDF using
   html2canvas (DOM -> canvas) and jsPDF (canvas -> PDF), both loaded from
   a CDN in index.html. Also handles the browser Print action.
   ========================================================================== */

const PdfExport = (() => {

  const A4_WIDTH_MM = 210;
  const A4_HEIGHT_MM = 297;

  function librariesReady() {
    return typeof window.html2canvas === 'function' && window.jspdf && window.jspdf.jsPDF;
  }

  /**
   * Render the given preview element to a multi-page A4 PDF and trigger download.
   * Slices the tall canvas into A4-height chunks so content is never cut mid-line
   * in a jarring way and no blank trailing pages are produced.
   */
  async function generate(previewEl, filename = 'CV.pdf') {
    if (!librariesReady()) {
      throw new Error('PDF libraries failed to load. Check your internet connection and try again.');
    }
    const { jsPDF } = window.jspdf;

    // Render at a higher pixel density for sharp text, but cap it so very
    // long CVs don't produce an oversized canvas that stalls the browser.
    const scale = Math.min(2.5, Math.max(1.5, 1400 / previewEl.offsetWidth));

    const canvas = await window.html2canvas(previewEl, {
      scale,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
      windowWidth: previewEl.scrollWidth,
      windowHeight: previewEl.scrollHeight
    });

    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });

    const pxPerMm = canvas.width / A4_WIDTH_MM;
    const pageHeightPx = Math.floor(A4_HEIGHT_MM * pxPerMm);
    const totalPages = Math.max(1, Math.ceil(canvas.height / pageHeightPx));

    for (let page = 0; page < totalPages; page++) {
      const sliceHeightPx = Math.min(pageHeightPx, canvas.height - page * pageHeightPx);
      if (sliceHeightPx <= 0) break;

      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = canvas.width;
      pageCanvas.height = sliceHeightPx;
      const ctx = pageCanvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
      ctx.drawImage(
        canvas,
        0, page * pageHeightPx, canvas.width, sliceHeightPx,
        0, 0, canvas.width, sliceHeightPx
      );

      const imgData = pageCanvas.toDataURL('image/jpeg', 0.95);
      const imgHeightMm = sliceHeightPx / pxPerMm;

      if (page > 0) pdf.addPage();
      pdf.addImage(imgData, 'JPEG', 0, 0, A4_WIDTH_MM, imgHeightMm);
    }

    pdf.save(filename);
    return totalPages;
  }

  function print(previewEl) {
    // Print the current preview by opening a clean print window that reuses
    // the same stylesheet, so on-screen chrome (buttons, zoom controls) never
    // ends up on paper.
    const printWindow = window.open('', '_blank', 'width=900,height=1200');
    if (!printWindow) {
      Utils.toast('Please allow pop-ups to print your CV.', 'error');
      return;
    }
    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map(node => node.outerHTML).join('\n');
    printWindow.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8">
      <title>Print CV</title>${styles}
      <style>body{margin:0;background:#fff;} .cv-page{box-shadow:none !important; margin:0 !important;}</style>
      </head><body>${previewEl.outerHTML}</body></html>`);
    printWindow.document.close();
    printWindow.onload = () => {
      printWindow.focus();
      printWindow.print();
    };
  }

  return { generate, print };
})();
