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
  const liveCtx = liveCanvas.getContext('2d', { willReadFrequently: true });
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

  // ========== CAMERA ==========
  let freezeCheckInterval = null;
  let lastFrameTime = 0;
  let reconnectAttempts = 0;
  let reconnectTimer = null;

  async function requestTemporaryPermission() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return false;
    const tries = [
      { video: { width: { ideal: 640 }, height: { ideal: 480 } }, audio: false },
      { video: true, audio: false }
    ];
    for (const c of tries) {
      try {
        const temp = await navigator.mediaDevices.getUserMedia(c);
        temp.getTracks().forEach(t => t.stop());
        return true;
      } catch (_) {}
    }
    return false;
  }

  async function listCameras(showAlertOnFail = false) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
      if (showAlertOnFail) alert('Browserul nu poate accesa camerele.');
      return [];
    }
    try {
      if (!stream) await requestTemporaryPermission();
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter(d => d.kind === 'videoinput');
      const prevSelected = (cameraSelect && cameraSelect.value) || localStorage.getItem('photobooth_last_cam_id') || '';

      if (cameraSelect) {
        cameraSelect.innerHTML = '<option value="">Selectează camera...</option>';
        videoDevices.forEach((d, i) => {
          const opt = document.createElement('option');
          opt.value = d.deviceId;
          const label = d.label || `Cameră ${i + 1}`;
          const isDslr = /canon|nikon|sony|eos|webcam utility|obs|virtual|capture|usb/i.test(label);
          opt.textContent = isDslr ? `📷 ${label}` : label;
          cameraSelect.appendChild(opt);
        });

        if (videoDevices.length > 0) {
          const hasPrev = videoDevices.some(d => d.deviceId === prevSelected);
          if (hasPrev) {
            cameraSelect.value = prevSelected;
          } else if (videoDevices.length === 1) {
            cameraSelect.value = videoDevices[0].deviceId;
          } else {
            const dslrCam = videoDevices.find(d => /canon|nikon|sony|eos|webcam utility|obs|capture/i.test(d.label || ''));
            cameraSelect.value = dslrCam ? dslrCam.deviceId : videoDevices[0].deviceId;
          }
        }
      }

      if (videoDevices.length === 0 && showAlertOnFail) {
        alert('Nu a fost găsită nicio cameră conectată.');
      }
      return videoDevices;
    } catch (err) {
      console.error('Camera list error', err);
      return [];
    }
  }

  async function startCamera(deviceId, isRetry = false) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      alert('Accesul la cameră este blocat de browser!');
      return;
    }

    stopCamera();
    if (!isRetry) reconnectAttempts = 0;

    if (!deviceId) {
      const devs = await listCameras(false);
      if (cameraSelect && cameraSelect.value) deviceId = cameraSelect.value;
      else if (devs.length > 0) deviceId = devs[0].deviceId;
    }

    const constraintsList = [];
    if (deviceId) {
      constraintsList.push(
        { video: { deviceId: { exact: deviceId }, width: { ideal: 1280, max: 1280 }, height: { ideal: 720, max: 720 }, frameRate: { ideal: 24, max: 30 } }, audio: false },
        { video: { deviceId: { exact: deviceId }, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false },
        { video: { deviceId: { exact: deviceId } }, audio: false }
      );
    }
    constraintsList.push(
      { video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
      { video: true, audio: false }
    );

    let lastError = null;
    for (const constraints of constraintsList) {
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        video.srcObject = stream;
        try { await video.play(); } catch (_) {}
        await waitForVideoFrames(video, 5000);

        const activeTrack = stream.getVideoTracks()[0];
        const actualId = activeTrack?.getSettings?.().deviceId || deviceId || '';
        currentDeviceId = actualId || null;

        await listCameras(false);
        if (actualId && cameraSelect && Array.from(cameraSelect.options).some(o => o.value === actualId)) {
          cameraSelect.value = actualId;
          localStorage.setItem('photobooth_last_cam_id', actualId);
        }

        startFreezeWatch();
        stream.getVideoTracks().forEach(track => {
          track.onended = () => scheduleReconnect();
        });

        reconnectAttempts = 0;
        updateCameraButton(true);
        saveSettings();
        resetIdleTimer();
        updateLivePipelineState();
        return;
      } catch (err) {
        lastError = err;
        stopCamera();
      }
    }

    updateCameraButton(false);
    alert('Eroare cameră: ' + (lastError?.message || 'necunoscută'));
  }

  function waitForVideoFrames(videoEl, timeoutMs) {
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
    video.srcObject = null;
  }

  function updateCameraButton(running) {
    if (!btnStartCamera) return;
    if (running) {
      btnStartCamera.textContent = '🔄 Reconectează cameră';
      btnStartCamera.classList.add('primary');
    } else {
      btnStartCamera.textContent = '▶ Pornește cameră';
    }
  }

  if (btnStartCamera) btnStartCamera.addEventListener('click', () => startCamera(cameraSelect ? cameraSelect.value : ''));
  if (btnRefreshCameras) btnRefreshCameras.addEventListener('click', () => listCameras(true));
  if (cameraSelect) {
    cameraSelect.addEventListener('change', () => {
      if (cameraSelect.value) {
        localStorage.setItem('photobooth_last_cam_id', cameraSelect.value);
        saveSettings();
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
      dot.classList.toggle('active', dot.dataset.color.toLowerCase() === textColor.toLowerCase());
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
      applyTextStyles
