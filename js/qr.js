// js/qr.js
// Generare QR Code – izolat de restul aplicației

window.PhotoBoothQR = (function () {
  /**
   * Generează un QR pe un canvas
   * @param {HTMLCanvasElement} canvas
   * @param {string} value - textul / URL-ul de codificat
   * @param {object} options
   */
  function render(canvas, value, options = {}) {
    if (!canvas) {
      console.error('[QR] Canvas lipsă');
      return;
    }

    const size = options.size || 240;
    const dark = options.dark || '#000000';
    const light = options.light || '#ffffff';

    // Pregătim canvas-ul
    canvas.width = size;
    canvas.height = size;
    canvas.style.width = size + 'px';
    canvas.style.height = size + 'px';
    canvas.style.display = 'block';
    canvas.style.background = light;
    canvas.style.borderRadius = '8px';

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, size, size);
    }

    if (typeof QRCode === 'undefined' || !QRCode.toCanvas) {
      console.error('[QR] Librăria QRCode nu este încărcată!');
      if (options.onError) {
        options.onError(new Error('Librăria QRCode nu este încărcată'));
      }
      return;
    }

    QRCode.toCanvas(
      canvas,
      value || 'PhotoBooth',
      {
        width: size,
        margin: options.margin ?? 2,
        errorCorrectionLevel: options.errorCorrectionLevel || 'M',
        color: {
          dark: dark,
          light: light
        }
      },
      (err) => {
        if (err) {
          console.error('[QR] Eroare la generare:', err);
          if (options.onError) options.onError(err);
          return;
        }

        // Forțăm din nou dimensiunea (unele browsere o resetează)
        canvas.style.width = size + 'px';
        canvas.style.height = size + 'px';
        canvas.style.maxWidth = '100%';

        if (options.onSuccess) options.onSuccess(canvas);
      }
    );
  }

  /**
   * Helper pentru aplicația ta – actualizează și textele de pe card
   */
  function renderToCard(options = {}) {
    const canvas = document.getElementById('qr-canvas');
    const caption = document.getElementById('qr-caption');
    const subcaption = document.getElementById('qr-subcaption');
    const card = document.getElementById('qr-side-card');

    if (card) card.classList.remove('hidden');
    if (caption) caption.textContent = options.caption || 'Cod QR poză';
    if (subcaption) subcaption.textContent = options.subcaption || '';

    render(canvas, options.value, {
      size: options.size || 240,
      onError: (err) => {
        if (subcaption) {
          subcaption.textContent = 'Eroare QR: ' + (err.message || err);
        }
      },
      onSuccess: options.onSuccess
    });
  }

  // Expunem API-ul public
  return {
    render,
    renderToCard
  };
})();
