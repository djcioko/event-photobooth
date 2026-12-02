(() => {
  // ========== STATE ==========
  let stream = null;
  let currentDeviceId = null;
  let timerSeconds = 3;
  let textFontFamily = 'system-ui, sans-serif';
  let textColor = '#ffffff';
  let cloudName = '';
  let uploadPreset = '';
  let uploadedPhotoUrls = {};
  let isEditing = false;
  let photos = [];
  let idleTimer = null;
  let slideshowInterval = null;
  let slideIndex = 0;
  let lastCaptureDataUrl = null;
  let dragTarget = null;
  let dragOffset = { x: 0, y: 0 };
  let logoScale = 1;
  let selectedOverlay = null;
  let isCapturing = false;

  // Background / Cut / Live Meet state
  let liveBgEnabled = false;
  let activeBgType = 'none';
  let activeBgId = 'none';
  let cutMode = 'autocut';
  let gsKeyColor = 'green';
  let gsTolerance = 40;
  let gsSoft = 15;
  let bgImage = null;
  let customBackgrounds = [];
  let selfieSegmentation = null;
  let autocutReady = false;
  let latestSegmentationMask = null;
  let liveRenderRunning = false;
  let isSendingFrame = false;

  // ========== DOM ==========
  const video = document.getElementById('camera');
  const liveCanvas = document.getElementById('liveCanvas');
  const liveCtx = liveCanvas?.getContext('2d', { willReadFrequently: true });
  const canvas = document.getElementById('captureCanvas');
  const overlays = document.getElementById('overlays');
  const textEvent = document.getElementById('text-event');
  const textSalon = document.getElementById('text-salon');
  const textDate = document.getElementById('text-date');
  const logoImg = document.getElementById('logo-overlay');
  const countdownEl = document.getElementById('countdown');
  const flashEl = document.getElementById('flash');
  const controlPanel = document.getElementById('control-panel');
  const resultScreen = document.getElementById('result-screen');
  const resultPhoto = document.getElementById('result-photo');
  const slideshow = document.getElementById('slideshow');
  const slideImg = document.getElementById('slide-img');
  const slideCaption = document.getElementById('slide-caption');
  const qrModal = document.getElementById('qr-side-card');
  const qrCanvas = document.getElementById('qr-canvas');
  const qrCaption = document.getElementById('qr-caption');
  const qrSubcaption = document.getElementById('qr-subcaption');
  const selectTextFont = document.getElementById('select-text-font');
  const inputTextColor = document.getElementById('input-text-color');
  const colorDots = document.querySelectorAll('.color-dot');
  const inputCloudName = document.getElementById('input-cloud-name');
  const inputUploadPreset = document.getElementById('input-upload-preset');
  const idleHint = document.getElementById('idle-hint');

  const cameraSelect = document.getElementById('camera-select');
  const btnRefreshCameras = document.getElementById('btn-refresh-cameras');
  const btnStartCamera = document.getElementById('btn-start-camera');
  const inputEvent = document.getElementById('input-event');
  const inputSalon = document.getElementById('input-salon');
  const inputDate = document.getElementById('input-date');
  const logoUpload = document.getElementById('logo-upload');
  const btnClearLogo = document.getElementById('btn-clear-logo');
  const timerSlider = document.getElementById('timer-slider');
  const timerValue = document.getElementById('timer-value');
  const btnEditMode = document.getElementById('btn-edit-mode');
  const btnCapture = document.getElementById('btn-capture');
  const btnPermanentPhoto = document.getElementById('btn-permanent-photo');
  const btnHidePanel = document.getElementById('btn-hide-panel');
  const btnShowPanel = document.getElementById('btn-show-panel');
  const btnFullscreen = document.getElementById('btn-fullscreen');

  const liveBgToggle = document.getElementById('live-bg-toggle');
  const liveBgLabel = document.getElementById('live-bg-label');
  const presetBtns = document.querySelectorAll('.bg-thumb[data-preset]');
  const bgUpload = document.getElementById('bg-upload');
  const customBgsWrap = document.getElementById('custom-bgs-wrap');
  const customBgsList = document.getElementById('custom-bgs-list');
  const cutModeSelect = document.getElementById('cut-mode');
  const gsOptions = document.getElementById('gs-options');
  const gsToleranceSlider = document.getElementById('gs-tolerance');
  const gsToleranceVal = document.getElementById('gs-tolerance-val');
  const gsSoftSlider = document.getElementById('gs-soft');
  const gsSoftVal = document.getElementById('gs-soft-val');
  const keyBtns = document.querySelectorAll('.key-btn');
  const autocutStatus = document.getElementById('autocut-status');
  const textSizeControls = document.getElementById('text-size-controls');
  const btnSizeMinus = document.getElementById('btn-size-minus');
  const btnSizePlus = document.getElementById('btn-size-plus');

  const btnDownload = document.getElementById('btn-download');
  const btnWhatsapp = document.getElementById('btn-whatsapp');
  const btnPrint = document.getElementById('btn-print');
  const btnQr = document.getElementById('btn-qr');
  const btnRetake = document.getElementById('btn-retake');
  const btnDone = document.getElementById('btn-done');
  const btnCloseQr = document.getElementById('btn-close-qr');

  // ========== PERSISTENCE ==========
  function saveSettings() {
    try {
      const settings = {
        liveBgEnabled,
        activeBgType,
        activeBgId,
        cutMode,
        gsKeyColor,
        gsTolerance,
        gsSoft,
        timerSeconds,
        textFontFamily,
        textColor,
        cloudName: inputCloudName ? inputCloudName.value.trim() : cloudName,
        uploadPreset: inputUploadPreset ? inputUploadPreset.value.trim() : uploadPreset,
        event: inputEvent ? inputEvent.value : '',
        salon: inputSalon ? inputSalon.value : '',
        date: inputDate ? inputDate.value : '',
        preferredCameraId: (cameraSelect && cameraSelect.value) || currentDeviceId || ''
      };
      localStorage.setItem('photobooth_settings_v2', JSON.stringify(settings));
    } catch (e) {
      console.warn('Could not save settings', e);
    }
  }

  function saveCustomBackgrounds() {
    try {
      localStorage.setItem('photobooth_custom_bgs_v2', JSON.stringify(customBackgrounds));
    } catch (e) {
      alert('Spațiul de stocare este plin. Șterge unul dintre fundalurile vechi.');
    }
  }

  // ========== PRESET BACKGROUNDS ==========
  const generatedPresets = {};

  function getPresetCanvas(presetName) {
    if (generatedPresets[presetName]) return generatedPresets[presetName];
    const c = document.createElement('canvas');
    c.width = 1920;
    c.height = 1080;
    const ctx = c.getContext('2d');

    if (presetName === 'gala') {
      const grad = ctx.createLinearGradient(0, 0, 1920, 1080);
      grad.addColorStop(0, '#1a120b');
      grad.addColorStop(0.5, '#3c2a21');
      grad.addColorStop(1, '#120c07');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1920, 1080);

      const colors = ['rgba(255, 215, 110, 0.28)', 'rgba(255, 240, 190, 0.22)', 'rgba(218, 165, 32, 0.25)'];
      for (let i = 0; i < 65; i++) {
        const x = (Math.sin(i * 78.233) * 0.5 + 0.5) * 1920;
        const y = (Math.cos(i * 45.164) * 0.5 + 0.5) * 1080;
        const r = 35 + (i % 7) * 28;
        const bGrad = ctx.createRadialGradient(x, y, 2, x, y, r);
        bGrad.addColorStop(0, colors[i % colors.length]);
        bGrad.addColorStop(1, 'rgba(255, 215, 110, 0)');
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (presetName === 'neon') {
      const grad = ctx.createLinearGradient(0, 0, 1920, 1080);
      grad.addColorStop(0, '#0f0c29');
      grad.addColorStop(0.5, '#302b63');
      grad.addColorStop(1, '#24243e');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1920, 1080);

      const beams = [
        { x: 350, color: 'rgba(0, 229, 255, 0.25)' },
        { x: 960, color: 'rgba(255, 0, 128, 0.25)' },
        { x: 1570, color: 'rgba(138, 43, 226, 0.28)' }
      ];
      beams.forEach(b => {
        const g = ctx.createRadialGradient(b.x, 120, 20, b.x, 540, 820);
        g.addColorStop(0, b.color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 1920, 1080);
      });
    } else if (presetName === 'redcarpet') {
      const grad = ctx.createLinearGradient(0, 0, 0, 1080);
      grad.addColorStop(0, '#3b000a');
      grad.addColorStop(0.6, '#7a0019');
      grad.addColorStop(1, '#1f0005');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1920, 1080);

      for (let x = 0; x < 1920; x += 96) {
        const fold = ctx.createLinearGradient(x, 0, x + 96, 0);
        fold.addColorStop(0, 'rgba(0,0,0,0.35)');
        fold.addColorStop(0.5, 'rgba(255,255,255,0.06)');
        fold.addColorStop(1, 'rgba(0,0,0,0.35)');
        ctx.fillStyle = fold;
        ctx.fillRect(x, 0, 96, 1080);
      }

      const spot = ctx.createRadialGradient(960, 480, 50, 960, 540, 850);
      spot.addColorStop(0, 'rgba(255, 223, 140, 0.22)');
      spot.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, 1920, 1080);
    } else if (presetName === 'tropical') {
      const sky = ctx.createLinearGradient(0, 0, 0, 720);
      sky.addColorStop(0, '#ff7e5f');
      sky.addColorStop(0.6, '#feb47b');
      sky.addColorStop(1, '#ffd194');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1920, 720);

      const sun = ctx.createRadialGradient(1350, 460, 20, 1350, 460, 240);
      sun.addColorStop(0, 'rgba(255, 250, 220, 0.95)');
      sun.addColorStop(0.4, 'rgba(255, 220, 130, 0.45)');
      sun.addColorStop(1, 'rgba(255, 220, 130, 0)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, 1920, 720);

      const sea = ctx.createLinearGradient(0, 720, 0, 1080);
      sea.addColorStop(0, '#0083b0');
      sea.addColorStop(1, '#00b4db');
      ctx.fillStyle = sea;
      ctx.fillRect(0, 720, 1920, 360);
    }

    generatedPresets[presetName] = c;
    return c;
  }

  // ========== CAMERA (îmbunătățit) ==========
  let freezeCheckInterval = null;
  let lastFrameTime = 0;
  let reconnectAttempts = 0;
  let reconnectTimer = null;

  function isSecureContext() {
    return window.isSecureContext || location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  }

  async function requestCameraPermission() {
    if (!navigator.mediaDevices?.getUserMedia) return false;

    const tries = [
      { video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
      { video: { width: { ideal: 640 }, height: { ideal: 480 } }, audio: false },
      { video: true, audio: false }
    ];

    for (const constraints of tries) {
      try {
        const tempStream = await navigator.mediaDevices.getUserMedia(constraints);
        tempStream.getTracks().forEach(t => t.stop());
        return true;
      } catch (err) {
        console.warn('Permission try failed:', err.name, err.message);
      }
    }
    return false;
  }

  async function listCameras(showAlertOnFail = false) {
    if (!navigator.mediaDevices?.enumerateDevices) {
      if (showAlertOnFail) alert('Browserul nu suportă enumerateDevices.');
      return [];
    }

    if (!isSecureContext()) {
      if (showAlertOnFail) {
        alert('Camera funcționează doar pe HTTPS sau localhost.\nDeschide aplicația prin http://localhost sau pe un server securizat.');
      }
      return [];
    }

    try {
      // Cerem permisiunea dacă nu avem încă stream activ (necesar pentru labels)
      if (!stream) {
        const ok = await requestCameraPermission();
        if (!ok && showAlertOnFail) {
          alert('Permisiunea pentru cameră a fost refuzată sau nu este disponibilă.\nVerifică setările browserului (iconița de lacăt din bara de adrese).');
        }
      }

      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter(d => d.kind === 'videoinput');

      const prevSelected =
        (cameraSelect && cameraSelect.value) ||
        localStorage.getItem('photobooth_last_cam_id') ||
        '';

      if (cameraSelect) {
        cameraSelect.innerHTML = '<option value="">Selectează camera...</option>';

        videoDevices.forEach((d, i) => {
          const opt = document.createElement('option');
          opt.value = d.deviceId;
          const label = d.label || `Cameră ${i + 1}`;
          // Marcăm camerele externe / DSLR / virtuale
          const isExternal = /canon|nikon|sony|eos|webcam utility|obs|virtual|capture|usb|logitech|razer/i.test(label);
          opt.textContent = isExternal ? `📷 ${label}` : label;
          cameraSelect.appendChild(opt);
        });

        if (videoDevices.length > 0) {
          const hasPrev = videoDevices.some(d => d.deviceId === prevSelected);
          if (hasPrev) {
            cameraSelect.value = prevSelected;
          } else {
            // Preferăm camera integrată a laptopului (de obicei prima sau cea fără "USB"/external)
            const integrated = videoDevices.find(d => {
              const l = (d.label || '').toLowerCase();
              return !/usb|logitech|razer|canon|nikon|sony|eos|obs|virtual|capture/i.test(l);
            });
            cameraSelect.value = (integrated || videoDevices[0]).deviceId;
          }
        }
      }

      if (videoDevices.length === 0 && showAlertOnFail) {
        alert('Nu a fost găsită nicio cameră.\n\nVerifică:\n• Camera este conectată / activată\n• Nu e folosită de altă aplicație (Zoom, Teams, OBS)\n• Permisiunile din browser');
      }

      return videoDevices;
    } catch (err) {
      console.error('Camera list error', err);
      if (showAlertOnFail) alert('Eroare la listarea camerelor: ' + (err.message || err.name));
      return [];
    }
  }

  async function startCamera(deviceId = '', isRetry = false) {
    if (!navigator.mediaDevices?.getUserMedia) {
      alert('Browserul nu suportă getUserMedia / accesul la cameră.');
      return;
    }

    if (!isSecureContext()) {
      alert('Camera necesită HTTPS sau localhost.\nRulează aplicația pe un server local (ex: Live Server, python -m http.server).');
      return;
    }

    stopCamera();
    if (!isRetry) reconnectAttempts = 0;

    // Dacă nu avem deviceId, încercăm să listăm și să alegem unul
    if (!deviceId) {
      const devs = await listCameras(false);
      if (cameraSelect?.value) deviceId = cameraSelect.value;
      else if (devs.length > 0) deviceId = devs[0].deviceId;
    }

    // Constrângeri – de la cele mai stricte la cele mai permisive
    const constraintsList = [];

    if (deviceId) {
      // ideal în loc de exact – mai tolerant
      constraintsList.push(
        {
          video: {
            deviceId: { ideal: deviceId },
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 30, max: 30 }
          },
          audio: false
        },
        {
          video: {
            deviceId: { ideal: deviceId },
            width: { ideal: 640 },
            height: { ideal: 480 }
          },
          audio: false
        },
        {
          video: { deviceId: { ideal: deviceId } },
          audio: false
        }
      );
    }

    // Fallback-uri fără deviceId
    constraintsList.push(
      {
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      },
      {
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      },
      { video: true, audio: false }
    );

    let lastError = null;

    for (const constraints of constraintsList) {
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        video.srcObject = stream;

        // Important pe unele browsere / dispozitive
        video.muted = true;
        video.playsInline = true;

        try {
          await video.play();
        } catch (playErr) {
          console.warn('video.play() warning:', playErr);
        }

        await waitForVideoFrames(video, 6000);

        const activeTrack = stream.getVideoTracks()[0];
        const settings = activeTrack?.getSettings?.() || {};
        const actualId = settings.deviceId || deviceId || '';

        currentDeviceId = actualId || null;

        // Re-listăm ca să avem labels actualizate
        await listCameras(false);

        if (actualId && cameraSelect) {
          const exists = Array.from(cameraSelect.options).some(o => o.value === actualId);
          if (exists) {
            cameraSelect.value = actualId;
            localStorage.setItem('photobooth_last_cam_id', actualId);
          }
        }

        startFreezeWatch();

        stream.getVideoTracks().forEach(track => {
          track.onended = () => {
            console.warn('Track ended – programăm reconectare');
            scheduleReconnect();
          };
        });

        reconnectAttempts = 0;
        updateCameraButton(true);
        saveSettings();
        resetIdleTimer();
        updateLivePipelineState();
        return; // succes
      } catch (err) {
        lastError = err;
        console.warn('getUserMedia failed with constraints:', constraints, err.name, err.message);
        stopCamera();
      }
    }

    updateCameraButton(false);

    let msg = 'Nu s-a putut porni camera.';
    if (lastError) {
      if (lastError.name === 'NotAllowedError' || lastError.name === 'PermissionDeniedError') {
        msg = 'Accesul la cameră a fost refuzat.\nApasă pe iconița de lacăt din bara de adrese și permite camera.';
      } else if (lastError.name === 'NotFoundError' || lastError.name === 'DevicesNotFoundError') {
        msg = 'Nicio cameră găsită. Verifică dacă e conectată și nu e folosită de altă aplicație.';
      } else if (lastError.name === 'NotReadableError' || lastError.name === 'TrackStartError') {
        msg = 'Camera este deja folosită de altă aplicație (Zoom, Teams, OBS etc.). Închide-le și reîncearcă.';
      } else {
        msg = 'Eroare cameră: ' + (lastError.message || lastError.name);
      }
    }
    alert(msg);
  }

  function waitForVideoFrames(videoEl, timeoutMs = 5000) {
    return new Promise((resolve, reject) => {
      const start = Date.now();
      function check() {
        if (videoEl.videoWidth > 0 && videoEl.readyState >= 2) {
          resolve();
          return;
        }
        if (Date.now() - start > timeoutMs) {
          reject(new Error('Timeout – nu primesc cadre de la cameră'));
          return;
        }
        requestAnimationFrame(check);
      }
      check();
    });
  }

  function startFreezeWatch() {
    stopFreezeWatch();
    lastFrameTime = Date.now();
    const probe = document.createElement('canvas');
    probe.width = 16;
    probe.height = 16;
    const pctx = probe.getContext('2d', { willReadFrequently: true });
    let lastHash = '';

    freezeCheckInterval = setInterval(() => {
      if (!stream || !video.srcObject) return;
      try {
        pctx.drawImage(video, 0, 0, 16, 16);
        const data = pctx.getImageData(0, 0, 16, 16).data;
        let hash = 0;
        for (let i = 0; i < data.length; i += 16) hash = (hash + data[i]) % 100000;
        const hashStr = String(hash);
        if (hashStr !== lastHash) {
          lastHash = hashStr;
          lastFrameTime = Date.now();
        } else if (Date.now() - lastFrameTime > 4500) {
          scheduleReconnect();
        }
      } catch (_) {}
    }, 1000);
  }

  function stopFreezeWatch() {
    if (freezeCheckInterval) {
      clearInterval(freezeCheckInterval);
      freezeCheckInterval = null;
    }
  }

  function scheduleReconnect() {
    if (reconnectTimer) return;
    if (reconnectAttempts >= 3) {
      updateCameraButton(false);
      reconnectAttempts = 0;
      return;
    }
    reconnectAttempts++;
    reconnectTimer = setTimeout(async () => {
      reconnectTimer = null;
      await startCamera(currentDeviceId, true);
    }, 800);
  }

  function stopCamera() {
    stopFreezeWatch();
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (stream) {
      stream.getTracks().forEach(t => {
        t.onended = null;
        t.stop();
      });
      stream = null;
    }
    if (video) video.srcObject = null;
  }

  function updateCameraButton(running) {
    if (!btnStartCamera) return;
    if (running) {
      btnStartCamera.textContent = '🔄 Reconectează cameră';
      btnStartCamera.classList.add('primary');
    } else {
      btnStartCamera.textContent = '▶ Pornește cameră';
      btnStartCamera.classList.remove('primary');
    }
  }

  // Event listeners cameră
  if (btnStartCamera) {
    btnStartCamera.addEventListener('click', () => {
      startCamera(cameraSelect ? cameraSelect.value : '');
    });
  }

  if (btnRefreshCameras) {
    btnRefreshCameras.addEventListener('click', async () => {
      await listCameras(true);
    });
  }

  if (cameraSelect) {
    cameraSelect.addEventListener('change', () => {
      if (cameraSelect.value) {
        localStorage.setItem('photobooth_last_cam_id', cameraSelect.value);
        saveSettings();
        // Dacă deja rulează, schimbă camera
        if (stream) startCamera(cameraSelect.value);
      }
    });
  }

  // ========== OVERLAYS ==========
  function applyTextStyles() {
    [textEvent, textSalon, textDate].forEach(el => {
      if (!el) return;
      el.style.fontFamily = textFontFamily;
      el.style.color = textColor;
    });
    if (selectTextFont) selectTextFont.value = textFontFamily;
    if (inputTextColor) inputTextColor.value = textColor;
    colorDots.forEach(dot => {
      dot.classList.toggle('active', (dot.dataset.color || '').toLowerCase() === textColor.toLowerCase());
    });
  }

  function updateTexts() {
    if (textEvent && inputEvent) textEvent.textContent = inputEvent.value || 'Eveniment';
    if (textSalon && inputSalon) textSalon.textContent = inputSalon.value || 'Salon';
    if (textDate && inputDate) textDate.textContent = inputDate.value || 'Data';
    applyTextStyles();
    saveSettings();
  }

  if (selectTextFont) {
    selectTextFont.addEventListener('change', () => {
      textFontFamily = selectTextFont.value;
      applyTextStyles();
      saveSettings();
    });
  }
  if (inputTextColor) {
    inputTextColor.addEventListener('input', () => {
      textColor = inputTextColor.value;
      applyTextStyles();
      saveSettings();
    });
  }
  colorDots.forEach(dot => {
    dot.addEventListener('click', () => {
      textColor = dot.dataset.color;
      applyTextStyles();
      saveSettings();
    });
  });

  if (inputEvent) inputEvent.addEventListener('input', updateTexts);
  if (inputSalon) inputSalon.addEventListener('input', updateTexts);
  if (inputDate) inputDate.addEventListener('input', updateTexts);

  if (logoUpload) {
    logoUpload.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        if (!logoImg) return;
        logoImg.src = ev.target.result;
        logoImg.style.display = 'block';
        logoImg.style.top = '5%';
        logoImg.style.right = '5%';
        logoImg.style.left = 'auto';
        logoImg.style.width = '180px';
        logoScale = 1;
        try { localStorage.setItem('photobooth_logo_v2', ev.target.result); } catch (_) {}
      };
      reader.readAsDataURL(file);
    });
  }

  if (btnClearLogo) {
    btnClearLogo.addEventListener('click', () => {
      if (logoImg) {
        logoImg.src = '';
        logoImg.style.display = 'none';
      }
      if (logoUpload) logoUpload.value = '';
      localStorage.removeItem('photobooth_logo_v2');
    });
  }

  // Edit mode & drag
  const draggableEls = [textEvent, textSalon, textDate, logoImg].filter(Boolean);
  draggableEls.forEach(el => {
    el.addEventListener('pointerdown', (e) => {
      selectedOverlay = el;
      draggableEls.forEach(x => x.classList.remove('selected'));
      el.classList.add('selected');
      if (!isEditing) return;
      dragTarget = el;
      const rect = el.getBoundingClientRect();
      dragOffset = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      el.setPointerCapture(e.pointerId);
    });

    el.addEventListener('pointermove', (e) => {
      if (!isEditing || dragTarget !== el || !overlays) return;
      const parentRect = overlays.getBoundingClientRect();
      const x = e.clientX - parentRect.left - dragOffset.x;
      const y = e.clientY - parentRect.top - dragOffset.y;
      el.style.left = `${Math.max(0, x)}px`;
      el.style.top = `${Math.max(0, y)}px`;
      el.style.right = 'auto';
      el.style.bottom = 'auto';
      el.style.transform = 'none';
    });

    el.addEventListener('pointerup', () => {
      dragTarget = null;
    });
  });

  if (btnEditMode) {
    btnEditMode.addEventListener('click', () => {
      isEditing = !isEditing;
      btnEditMode.classList.toggle('active', isEditing);
      if (textSizeControls) textSizeControls.classList.toggle('hidden', !isEditing);
      if (overlays) overlays.classList.toggle('editing', isEditing);
    });
  }

  function resizeSelectedOverlay(delta) {
    const target = selectedOverlay || textEvent;
    if (!target) return;
    if (target === logoImg) {
      logoScale = Math.max(0.4, Math.min(3, logoScale + delta * 0.15));
      target.style.width = `${Math.round(180 * logoScale)}px`;
    } else {
      const currentSize = parseFloat(getComputedStyle(target).fontSize) || 36;
      const nextSize = Math.max(14, Math.min(140, currentSize + delta * 4));
      target.style.fontSize = `${nextSize}px`;
    }
  }

  if (btnSizeMinus) btnSizeMinus.addEventListener('click', () => resizeSelectedOverlay(-1));
  if (btnSizePlus) btnSizePlus.addEventListener('click', () => resizeSelectedOverlay(1));

  // ========== BACKGROUNDS & CHROMA KEY ==========
  function updateLiveSwitchUI() {
    if (liveBgToggle) liveBgToggle.checked = liveBgEnabled;
    if (liveBgLabel) liveBgLabel.textContent = liveBgEnabled ? 'ON' : 'OFF';
  }

  function highlightActiveBgTile() {
    presetBtns.forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.custom-bg-item').forEach(el => el.classList.remove('active'));

    if (activeBgType === 'none' || activeBgType === 'blur' || activeBgType === 'preset') {
      const btn = document.querySelector(`.bg-thumb[data-preset="${activeBgId}"]`);
      if (btn) btn.classList.add('active');
    } else if (activeBgType === 'custom') {
      const item = document.querySelector(`.custom-bg-item[data-custom-idx="${activeBgId}"]`);
      if (item) item.classList.add('active');
    }
  }

  function renderCustomBackgroundsList() {
    if (!customBgsList || !customBgsWrap) return;
    customBgsList.innerHTML = '';
    if (customBackgrounds.length === 0) {
      customBgsWrap.classList.add('hidden');
      return;
    }
    customBgsWrap.classList.remove('hidden');

    customBackgrounds.forEach((dataUrl, idx) => {
      const item = document.createElement('div');
      item.className = 'custom-bg-item';
      item.dataset.customIdx = String(idx);
      item.style.backgroundImage = `url(${dataUrl})`;

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'custom-bg-del';
      delBtn.textContent = '×';
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        customBackgrounds.splice(idx, 1);
        saveCustomBackgrounds();
        if (activeBgType === 'custom' && Number(activeBgId) === idx) {
          selectBackground('none', 'none', false);
        } else if (activeBgType === 'custom' && Number(activeBgId) > idx) {
          activeBgId = String(Number(activeBgId) - 1);
          saveSettings();
        }
        renderCustomBackgroundsList();
        highlightActiveBgTile();
      });

      item.addEventListener('click', () => selectBackground('custom', String(idx), true));
      item.appendChild(delBtn);
      customBgsList.appendChild(item);
    });
    highlightActiveBgTile();
  }

  function selectBackground(type, id, autoEnable = true) {
    activeBgType = type;
    activeBgId = id;
    if (type === 'none') {
      bgImage = null;
      liveBgEnabled = false;
    } else {
      if (autoEnable) liveBgEnabled = true;
      if (type === 'blur') bgImage = null;
      else if (type === 'preset') bgImage = getPresetCanvas(id);
      else if (type === 'custom') {
        const dataUrl = customBackgrounds[Number(id)];
        if (dataUrl) {
          const img = new Image();
          img.onload = () => { bgImage = img; };
          img.src = dataUrl;
        }
      }
    }
    updateLiveSwitchUI();
    highlightActiveBgTile();
    saveSettings();
    updateLivePipelineState();
  }

  if (liveBgToggle) {
    liveBgToggle.addEventListener('change', () => {
      liveBgEnabled = liveBgToggle.checked;
      if (liveBgEnabled && activeBgType === 'none') {
        activeBgType = 'blur';
        activeBgId = 'blur';
        highlightActiveBgTile();
      }
      updateLiveSwitchUI();
      saveSettings();
      updateLivePipelineState();
    });
  }

  presetBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const preset = btn.dataset.preset;
      if (preset === 'none') selectBackground('none', 'none', false);
      else if (preset === 'blur') selectBackground('blur', 'blur', true);
      else selectBackground('preset', preset, true);
    });
  });

  if (bgUpload) {
    bgUpload.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const tempImg = new Image();
        tempImg.onload = () => {
          const maxDim = 1920;
          let w = tempImg.width;
          let h = tempImg.height;
          if (w > maxDim || h > maxDim) {
            if (w > h) { h = Math.round((h * maxDim) / w); w = maxDim; }
            else { w = Math.round((w * maxDim) / h); h = maxDim; }
          }
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          c.getContext('2d').drawImage(tempImg, 0, 0, w, h);
          customBackgrounds.unshift(c.toDataURL('image/jpeg', 0.85));
          if (customBackgrounds.length > 8) customBackgrounds.pop();
          saveCustomBackgrounds();
          renderCustomBackgroundsList();
          selectBackground('custom', '0', true);
        };
        tempImg.src = ev.target.result;
      };
      reader.readAsDataURL(file);
      bgUpload.value = '';
    });
  }

  if (cutModeSelect) {
    cutModeSelect.addEventListener('change', () => {
      cutMode = cutModeSelect.value;
      if (gsOptions) gsOptions.classList.toggle('hidden', cutMode !== 'greenscreen');
      saveSettings();
      updateLivePipelineState();
    });
  }

  keyBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      keyBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      gsKeyColor = btn.dataset.key;
      saveSettings();
    });
  });

  if (gsToleranceSlider) {
    gsToleranceSlider.addEventListener('input', () => {
      gsTolerance = parseInt(gsToleranceSlider.value, 10);
      if (gsToleranceVal) gsToleranceVal.textContent = gsTolerance;
      saveSettings();
    });
  }

  if (gsSoftSlider) {
    gsSoftSlider.addEventListener('input', () => {
      gsSoft = parseInt(gsSoftSlider.value, 10);
      if (gsSoftVal) gsSoftVal.textContent = gsSoft;
      saveSettings();
    });
  }

  function chromaKey(fgData, bgData, keyRgb, tol, soft) {
    const d = fgData.data;
    const b = bgData.data;
    const [kr, kg, kb] = keyRgb;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], bl = d[i + 2];
      const dist = Math.hypot(r - kr, g - kg, bl - kb);
      if (dist < tol) {
        d[i] = b[i];
        d[i + 1] = b[i + 1];
        d[i + 2] = b[i + 2];
      } else if (dist < tol + soft) {
        const t = (dist - tol) / Math.max(1, soft);
        d[i] = Math.round(b[i] * (1 - t) + r * t);
        d[i + 1] = Math.round(b[i + 1] * (1 - t) + g * t);
        d[i + 2] = Math.round(b[i + 2] * (1 - t) + bl * t);
      }
    }
  }

  async function initAutoCut() {
    if (autocutReady || selfieSegmentation) return;
    if (typeof SelfieSegmentation === 'undefined') {
      if (autocutStatus) {
        autocutStatus.style.display = 'block';
        autocutStatus.textContent = 'Auto Cut AI: librăria nu s-a încărcat.';
      }
      return;
    }
    try {
      if (autocutStatus) {
        autocutStatus.style.display = 'block';
        autocutStatus.textContent = 'Auto Cut AI: se încarcă modelul live...';
      }
      selfieSegmentation = new SelfieSegmentation({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`
      });
      selfieSegmentation.setOptions({ modelSelection: 1, selfieMode: false });
      selfieSegmentation.onResults((results) => {
        latestSegmentationMask = results.segmentationMask;
        isSendingFrame = false;
      });
      await selfieSegmentation.initialize();
      autocutReady = true;
      if (autocutStatus) autocutStatus.textContent = 'Auto Cut AI: activ ✓ (live pe ecran)';
    } catch (err) {
      console.error(err);
      if (autocutStatus) autocutStatus.textContent = 'Auto Cut AI: eroare la încărcare model';
      autocutReady = false;
    }
  }

  function drawCoverSource(ctx, source, w, h) {
    const sw0 = source.videoWidth || source.width;
    const sh0 = source.videoHeight || source.height;
    if (!sw0 || !sh0) return;
    const srcRatio = sw0 / sh0;
    const dstRatio = w / h;
    let sx = 0, sy = 0, sw = sw0, sh = sh0;
    if (srcRatio > dstRatio) {
      sw = sh0 * dstRatio;
      sx = (sw0 - sw) / 2;
    } else {
      sh = sw0 / dstRatio;
      sy = (sh0 - sh) / 2;
    }
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, w, h);
  }

  const offPersonCanvas = document.createElement('canvas');
  const offPersonCtx = offPersonCanvas.getContext('2d');
  const offBgCanvas = document.createElement('canvas');
  const offBgCtx = offBgCanvas.getContext('2d', { willReadFrequently: true });

  function compositeFrameToContext(targetCtx, w, h) {
    if (!liveBgEnabled || activeBgType === 'none') {
      targetCtx.drawImage(video, 0, 0, w, h);
      return;
    }

    if (offBgCanvas.width !== w || offBgCanvas.height !== h) {
      offBgCanvas.width = w;
      offBgCanvas.height = h;
    }
    offBgCtx.clearRect(0, 0, w, h);

    if (activeBgType === 'blur') {
      offBgCtx.save();
      offBgCtx.filter = 'blur(18px)';
      offBgCtx.drawImage(video, -24, -24, w + 48, h + 48);
      offBgCtx.restore();
    } else if (bgImage) {
      drawCoverSource(offBgCtx, bgImage, w, h);
    } else {
      offBgCtx.drawImage(video, 0, 0, w, h);
    }

    if (cutMode === 'greenscreen') {
      targetCtx.drawImage(video, 0, 0, w, h);
      const fgData = targetCtx.getImageData(0, 0, w, h);
      const bgData = offBgCtx.getImageData(0, 0, w, h);
      const keyRgb = gsKeyColor === 'green' ? [0, 177, 64] : [0, 71, 187];
      chromaKey(fgData, bgData, keyRgb, gsTolerance, gsSoft);
      targetCtx.putImageData(fgData, 0, 0);
    } else {
      targetCtx.drawImage(offBgCanvas, 0, 0, w, h);
      if (latestSegmentationMask) {
        if (offPersonCanvas.width !== w || offPersonCanvas.height !== h) {
          offPersonCanvas.width = w;
          offPersonCanvas.height = h;
        }
        offPersonCtx.clearRect(0, 0, w, h);
        offPersonCtx.drawImage(video, 0, 0, w, h);
        offPersonCtx.globalCompositeOperation = 'destination-in';
        offPersonCtx.drawImage(latestSegmentationMask, 0, 0, w, h);
        offPersonCtx.globalCompositeOperation = 'source-over';
        targetCtx.drawImage(offPersonCanvas, 0, 0, w, h);
      } else {
        targetCtx.drawImage(video, 0, 0, w, h);
      }
    }
  }

  function updateLivePipelineState() {
    const useLiveCanvas = Boolean(liveBgEnabled && activeBgType !== 'none' && stream);
    if (liveCanvas) liveCanvas.classList.toggle('hidden', !useLiveCanvas);
    if (useLiveCanvas && cutMode === 'autocut') initAutoCut();
    if (useLiveCanvas && !liveRenderRunning) {
      liveRenderRunning = true;
      requestAnimationFrame(renderLiveLoop);
    }
  }

  async function renderLiveLoop() {
    if (!liveBgEnabled || activeBgType === 'none' || !stream) {
      liveRenderRunning = false;
      if (liveCanvas) liveCanvas.classList.add('hidden');
      return;
    }

    if (video.videoWidth > 0 && video.readyState >= 2) {
      const w = video.videoWidth;
      const h = video.videoHeight;
      if (liveCanvas.width !== w || liveCanvas.height !== h) {
        liveCanvas.width = w;
        liveCanvas.height = h;
      }

      if (cutMode === 'autocut' && autocutReady && selfieSegmentation && !isSendingFrame) {
        isSendingFrame = true;
        try {
          await selfieSegmentation.send({ image: video });
        } catch (_) {
          isSendingFrame = false;
        }
      }

      compositeFrameToContext(liveCtx, w, h);
    }

    requestAnimationFrame(renderLiveLoop);
  }

  // ========== CAPTURE & OVERLAYS ON FINAL PHOTO ==========
  function drawHtmlOverlaysToCanvas(ctx, w, h) {
    if (!overlays) return;
    const parentRect = overlays.getBoundingClientRect();
    if (!parentRect.width || !parentRect.height) return;

    const scaleX = w / parentRect.width;
    const scaleY = h / parentRect.height;

    [textEvent, textSalon, textDate].forEach(el => {
      if (!el || !el.textContent) return;
      const rect = el.getBoundingClientRect();
      if (!rect.width && !rect.height) return;
      const cs = getComputedStyle(el);
      const fontSize = parseFloat(cs.fontSize) || 32;

      ctx.save();
      ctx.font = `${cs.fontWeight || '700'} ${fontSize * scaleY}px ${textFontFamily}`;
      ctx.fillStyle = textColor;
      ctx.textBaseline = 'top';
      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = 8 * scaleY;
      ctx.shadowOffsetX = 2 * scaleX;
      ctx.shadowOffsetY = 2 * scaleY;

      const x = (rect.left - parentRect.left) * scaleX;
      const y = (rect.top - parentRect.top) * scaleY;
      ctx.fillText(el.textContent, x, y);
      ctx.restore();
    });

    if (logoImg && logoImg.style.display !== 'none' && logoImg.complete && logoImg.naturalWidth > 0) {
      const rect = logoImg.getBoundingClientRect();
      const x = (rect.left - parentRect.left) * scaleX;
      const y = (rect.top - parentRect.top) * scaleY;
      const lw = rect.width * scaleX;
      const lh = rect.height * scaleY;
      ctx.drawImage(logoImg, x, y, lw, lh);
    }
  }

  function runCountdown(seconds) {
    return new Promise((resolve) => {
      if (!countdownEl || seconds <= 0) return resolve();
      let current = seconds;
      countdownEl.textContent = String(current);
      countdownEl.classList.remove('hidden');

      const interval = setInterval(() => {
        current--;
        if (current <= 0) {
          clearInterval(interval);
          countdownEl.classList.add('hidden');
          resolve();
        } else {
          countdownEl.textContent = String(current);
        }
      }, 1000);
    });
  }

  async function capturePhoto() {
    if (isCapturing) return;
    if (!stream || video.videoWidth === 0) {
      alert('Pornește mai întâi camera!');
      return;
    }
    isCapturing = true;
    stopSlideshow();

    try {
      await runCountdown(timerSeconds);

      if (flashEl) {
        flashEl.classList.add('active');
        setTimeout(() => flashEl.classList.remove('active'), 220);
      }

      const w = video.videoWidth;
      const h = video.videoHeight;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');

      // Mirror like selfie preview
      ctx.save();
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
      if (liveBgEnabled && activeBgType !== 'none') {
        compositeFrameToContext(ctx, w, h);
      } else {
        ctx.drawImage(video, 0, 0, w, h);
      }
      ctx.restore();

      drawHtmlOverlaysToCanvas(ctx, w, h);

      const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
      lastCaptureDataUrl = dataUrl;
      photos.push({
        dataUrl,
        timestamp: new Date().toISOString(),
        event: inputEvent ? inputEvent.value : '',
        salon: inputSalon ? inputSalon.value : '',
        date: inputDate ? inputDate.value : ''
      });

      if (resultPhoto) resultPhoto.src = dataUrl;
      if (qrModal) qrModal.classList.add('hidden');
      if (resultScreen) resultScreen.classList.remove('hidden');
    } finally {
      isCapturing = false;
      resetIdleTimer();
    }
  }

  if (btnCapture) btnCapture.addEventListener('click', capturePhoto);
  if (btnPermanentPhoto) btnPermanentPhoto.addEventListener('click', capturePhoto);

  // ========== RESULT ACTIONS & CLOUDINARY QR ==========
  if (btnDownload) {
    btnDownload.addEventListener('click', () => {
      if (!lastCaptureDataUrl) return;
      const a = document.createElement('a');
      a.href = lastCaptureDataUrl;
      a.download = `photobooth-${Date.now()}.jpg`;
      a.click();
    });
  }

  if (btnPrint) {
    btnPrint.addEventListener('click', () => {
      if (!lastCaptureDataUrl) return;
      const win = window.open('', '_blank');
      if (!win) return;
      win.document.write(
        `<html><body style="margin:0;display:flex;justify-content:center;align-items:center;"><img src="${lastCaptureDataUrl}" style="max-width:100%;max-height:100vh;" onload="window.print();window.close();" /></body></html>`
      );
      win.document.close();
    });
  }

  async function uploadPhotoToCloudinary(dataUrl) {
    const cName = (inputCloudName ? inputCloudName.value.trim() : cloudName) || '';
    const uPreset = (inputUploadPreset ? inputUploadPreset.value.trim() : uploadPreset) || '';
    if (!cName || !uPreset) return null;

    const cacheKey = `${cName}::${uPreset}::${dataUrl.slice(-80)}::${dataUrl.length}`;
    if (uploadedPhotoUrls[cacheKey]) return uploadedPhotoUrls[cacheKey];

    const formData = new FormData();
    formData.append('file', dataUrl);
    formData.append('upload_preset', uPreset);

    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cName)}/image/upload`,
      {
        method: 'POST',
        body: formData
      }
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Cloudinary ${res.status}: ${errText}`);
    }

    const data = await res.json();
    if (!data.secure_url) throw new Error('Lipsă secure_url');
    uploadedPhotoUrls[cacheKey] = data.secure_url;
    return data.secure_url;
  }

  function renderQrToCanvas(value, captionText, subcaptionText) {
    if (qrCaption) qrCaption.textContent = captionText || 'Cod QR poză';
    if (qrSubcaption) qrSubcaption.textContent = subcaptionText || '';
    if (!qrCanvas) return;

    if (typeof QRCode !== 'undefined' && QRCode.toCanvas) {
      QRCode.toCanvas(
        qrCanvas,
        value,
        {
          width: 220,
          margin: 2,
          errorCorrectionLevel: 'M'
        },
        (err) => {
          if (err) console.error('QR error:', err);
        }
      );
    }
  }

  if (btnQr) {
    btnQr.addEventListener('click', async () => {
      const photoData = lastCaptureDataUrl || (resultPhoto ? resultPhoto.src : '');
      if (!photoData) {
        alert('Nu există nicio fotografie capturată.');
        return;
      }

      if (qrModal) qrModal.classList.remove('hidden');
      const prevLabel = btnQr.textContent;
      btnQr.disabled = true;
      btnQr.textContent = '⏳ Încarc QR...';

      try {
        const url = await uploadPhotoToCloudinary(photoData);
        if (url) {
          renderQrToCanvas(url, 'Scanează pentru poză', url);
        } else {
          const localInfo = `PhotoBooth | ${(inputEvent && inputEvent.value) || 'Eveniment'} | Fișier salvat local`;
          renderQrToCanvas(localInfo, 'Mod local (fără Cloudinary)', 'Completează Cloud Name & Preset pentru link direct');
        }
      } catch (err) {
        console.error(err);
        const errInfo = `PhotoBooth | ${(inputEvent && inputEvent.value) || 'Eveniment'} | Eroare upload`;
        renderQrToCanvas(errInfo, 'Eroare la încărcarea pe Cloudinary', 'Verifică Cloud Name și Preset-ul Unsigned');
      } finally {
        btnQr.disabled = false;
        btnQr.textContent = prevLabel || '📱 QR Code';
      }
    });
  }

  if (btnCloseQr) {
    btnCloseQr.addEventListener('click', () => {
      if (qrModal) qrModal.classList.add('hidden');
    });
  }

  if (btnWhatsapp) {
    btnWhatsapp.addEventListener('click', async () => {
      const photoData = lastCaptureDataUrl || (resultPhoto ? resultPhoto.src : '');
      if (!photoData) return;
      try {
        const url = await uploadPhotoToCloudinary(photoData);
        const msg = url
          ? `Fotografia ta de la eveniment: ${url}`
          : `Fotografia ta de la ${(inputEvent && inputEvent.value) || 'eveniment'} a fost salvată pe dispozitiv.`;
        window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
      } catch (_) {
        window.open(
          `https://wa.me/?text=${encodeURIComponent('Fotografia ta de la eveniment a fost capturată!')}`,
          '_blank'
        );
      }
    });
  }

  if (btnRetake) {
    btnRetake.addEventListener('click', () => {
      if (qrModal) qrModal.classList.add('hidden');
      if (resultScreen) resultScreen.classList.add('hidden');
      resetIdleTimer();
    });
  }

  if (btnDone) {
    btnDone.addEventListener('click', () => {
      if (qrModal) qrModal.classList.add('hidden');
      if (resultScreen) resultScreen.classList.add('hidden');
      resetIdleTimer();
    });
  }

  // ========== PANEL, FULLSCREEN, TIMER & SLIDESHOW ==========
  if (btnHidePanel) {
    btnHidePanel.addEventListener('click', () => {
      if (controlPanel) controlPanel.classList.add('hidden');
      if (btnShowPanel) btnShowPanel.classList.remove('hidden');
    });
  }

  if (btnShowPanel) {
    btnShowPanel.addEventListener('click', () => {
      if (controlPanel) controlPanel.classList.remove('hidden');
      if (btnShowPanel) btnShowPanel.classList.add('hidden');
    });
  }

  if (btnFullscreen) {
    btnFullscreen.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });
  }

  if (timerSlider) {
    timerSlider.addEventListener('input', () => {
      timerSeconds = parseInt(timerSlider.value, 10);
      if (timerValue) timerValue.textContent = timerSeconds;
      saveSettings();
    });
  }

  if (inputCloudName) inputCloudName.addEventListener('change', saveSettings);
  if (inputUploadPreset) inputUploadPreset.addEventListener('change', saveSettings);

  function stopSlideshow() {
    if (slideshowInterval) {
      clearInterval(slideshowInterval);
      slideshowInterval = null;
    }
    if (slideshow) slideshow.classList.add('hidden');
    if (idleHint) idleHint.classList.add('hidden');
  }

  function startSlideshow() {
    if (photos.length === 0 || !slideshow || !slideImg) return;
    slideshow.classList.remove('hidden');
    slideIndex = 0;
    const showNext = () => {
      const p = photos[slideIndex % photos.length];
      slideImg.src = p.dataUrl;
      if (slideCaption) slideCaption.textContent = [p.event, p.salon, p.date].filter(Boolean).join(' • ');
      slideIndex++;
    };
    showNext();
    slideshowInterval = setInterval(showNext, 4000);
  }

  function resetIdleTimer() {
    stopSlideshow();
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (resultScreen && !resultScreen.classList.contains('hidden')) return;
      if (photos.length > 0) startSlideshow();
      else if (idleHint) idleHint.classList.remove('hidden');
    }, 60000);
  }

  ['pointerdown', 'keydown'].forEach(ev => {
    document.addEventListener(ev, () => {
      if (slideshow && !slideshow.classList.contains('hidden')) stopSlideshow();
      resetIdleTimer();
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && document.activeElement?.tagName !== 'INPUT') {
      capturePhoto();
    }
  });

  // ========== RESTORE SAVED SETTINGS ON STARTUP ==========
  function loadSavedState() {
    try {
      const rawCustom = localStorage.getItem('photobooth_custom_bgs_v2');
      if (rawCustom) {
        const parsedCustom = JSON.parse(rawCustom);
        if (Array.isArray(parsedCustom)) customBackgrounds = parsedCustom;
      }
    } catch (_) {}
    renderCustomBackgroundsList();

    try {
      const savedLogo = localStorage.getItem('photobooth_logo_v2');
      if (savedLogo && logoImg) {
        logoImg.src = savedLogo;
        logoImg.style.display = 'block';
        logoImg.style.top = '5%';
        logoImg.style.right = '5%';
        logoImg.style.left = 'auto';
        logoImg.style.width = '180px';
      }
    } catch (_) {}

    try {
      const raw = localStorage.getItem('photobooth_settings_v2');
      if (!raw) return;
      const s = JSON.parse(raw);

      if (typeof s.timerSeconds === 'number') {
        timerSeconds = s.timerSeconds;
        if (timerSlider) timerSlider.value = timerSeconds;
        if (timerValue) timerValue.textContent = timerSeconds;
      }
      if (s.textFontFamily) textFontFamily = s.textFontFamily;
      if (s.textColor) textColor = s.textColor;

      if (s.cloudName) {
        cloudName = s.cloudName;
        if (inputCloudName) inputCloudName.value = s.cloudName;
      }
      if (s.uploadPreset) {
        uploadPreset = s.uploadPreset;
        if (inputUploadPreset) inputUploadPreset.value = s.uploadPreset;
      }

      if (typeof s.event === 'string' && inputEvent) inputEvent.value = s.event;
      if (typeof s.salon === 'string' && inputSalon) inputSalon.value = s.salon;
      if (typeof s.date === 'string' && inputDate) inputDate.value = s.date;

      if (s.cutMode) {
        cutMode = s.cutMode;
        if (cutModeSelect) cutModeSelect.value = cutMode;
        if (gsOptions) gsOptions.classList.toggle('hidden', cutMode !== 'greenscreen');
      }
      if (s.gsKeyColor) {
        gsKeyColor = s.gsKeyColor;
        keyBtns.forEach(b => b.classList.toggle('active', b.dataset.key === gsKeyColor));
      }
      if (typeof s.gsTolerance === 'number') {
        gsTolerance = s.gsTolerance;
        if (gsToleranceSlider) gsToleranceSlider.value = gsTolerance;
        if (gsToleranceVal) gsToleranceVal.textContent = gsTolerance;
      }
      if (typeof s.gsSoft === 'number') {
        gsSoft = s.gsSoft;
        if (gsSoftSlider) gsSoftSlider.value = gsSoft;
        if (gsSoftVal) gsSoftVal.textContent = gsSoft;
      }

      updateTexts();

      if (s.activeBgType && s.activeBgType !== 'none') {
        selectBackground(s.activeBgType, String(s.activeBgId || 'blur'), Boolean(s.liveBgEnabled));
      } else {
        liveBgEnabled = Boolean(s.liveBgEnabled);
        updateLiveSwitchUI();
        highlightActiveBgTile();
      }
    } catch (e) {
      console.warn('Could not restore settings', e);
    }
  }

  // Paint preset thumbnails
  ['gala', 'neon', 'redcarpet', 'tropical'].forEach(name => {
    const btn = document.querySelector(`.bg-thumb[data-preset="${name}"]`);
    if (btn) {
      const thumbCanvas = getPresetCanvas(name);
      btn.style.backgroundImage = `url(${thumbCanvas.toDataURL('image/jpeg', 0.6)})`;
    }
  });

  // ========== STARTUP ==========
  loadSavedState();

  // Listăm camerele și încercăm să pornim automat (dacă e posibil)
  (async () => {
    await listCameras(false);

    // Auto-start doar dacă avem o cameră selectată
    const preferredId = cameraSelect?.value || localStorage.getItem('photobooth_last_cam_id') || '';
    if (preferredId || (cameraSelect && cameraSelect.options.length > 1)) {
      // Mic delay ca să se stabilizeze UI-ul
      setTimeout(() => {
        startCamera(preferredId || cameraSelect?.value || '');
      }, 400);
    }
  })();

  resetIdleTimer();
})();
