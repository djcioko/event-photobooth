(() => {
  // ========== STATE ==========
  let stream = null;
  let currentDeviceId = null;
  let timerSeconds = 3;
  let textFontFamily = 'system-ui, sans-serif';
  let textColor = '#ffffff';
  let cloudName = '';
  let uploadPreset = '';
  let uploadedPhotoUrls = {}; // cache by dataUrl snippet -> url
  let isEditing = false;
  let photos = []; // {dataUrl, timestamp, event, salon, date}
  let idleTimer = null;
  let slideshowInterval = null;
  let slideIndex = 0;
  let lastCaptureDataUrl = null;
  let dragTarget = null;
  let dragOffset = { x: 0, y: 0 };
  let logoScale = 1;

  // Background / Cut / Live Meet state
  let liveBgEnabled = false;       // ON / OFF switch
  let activeBgType = 'none';       // 'none' | 'blur' | 'preset' | 'custom'
  let activeBgId = 'none';         // preset id or custom index
  let cutMode = 'autocut';         // 'autocut' | 'greenscreen'
  let gsKeyColor = 'green';
  let gsTolerance = 40;
  let gsSoft = 15;
  let bgImage = null;              // HTMLImageElement / Canvas for active background
  let customBackgrounds = [];      // Array of dataUrls saved in localStorage
  let selfieSegmentation = null;
  let autocutReady = false;
  let latestSegmentationMask = null;
  let liveRenderRunning = false;
  let isSendingFrame = false;
  let selectedOverlay = null;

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
  const btnHidePanel = document.getElementById('btn-hide-panel');
  const btnShowPanel = document.getElementById('btn-show-panel');
  const btnFullscreen = document.getElementById('btn-fullscreen');

  // Background / Live Meet DOM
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

  // Result buttons
  const btnDownload = document.getElementById('btn-download');
  const btnWhatsapp = document.getElementById('btn-whatsapp');
  const btnPrint = document.getElementById('btn-print');
  const btnQr = document.getElementById('btn-qr');
  const btnRetake = document.getElementById('btn-retake');
  const btnDone = document.getElementById('btn-done');
  const btnCloseQr = document.getElementById('btn-close-qr');

  // ========== PERSISTENCE (REMEMBER SETTINGS ON RESTART) ==========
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
        cloudName: (inputCloudName ? inputCloudName.value.trim() : cloudName),
        uploadPreset: (inputUploadPreset ? inputUploadPreset.value.trim() : uploadPreset),
        event: inputEvent.value,
        salon: inputSalon.value,
        date: inputDate.value,
        preferredCameraId: cameraSelect.value || currentDeviceId || ''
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

  // ========== BUILT-IN HIGH-RES PRESET BACKGROUNDS GENERATOR ==========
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

  // Paint thumbnail previews on preset buttons
  ['gala', 'neon', 'redcarpet', 'tropical'].forEach(name => {
    const btn = document.querySelector(`.bg-thumb[data-preset="${name}"]`);
    if (btn) {
      const thumbCanvas = getPresetCanvas(name);
      btn.style.backgroundImage = `url(${thumbCanvas.toDataURL('image/jpeg', 0.6)})`;
    }
  });

  // ========== CAMERA DETECTION & STREAMING ==========
  let freezeCheckInterval = null;
  let lastFrameTime = 0;
  let reconnectAttempts = 0;

  async function requestTemporaryPermission() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return false;
    // Try gentle constraints first, then generic video:true
    const tries = [
      { video: { width: { ideal: 640 }, height: { ideal: 480 } }, audio: false },
      { video: true, audio: false }
    ];
    for (const c of tries) {
      try {
        const temp = await navigator.mediaDevices.getUserMedia(c);
        temp.getTracks().forEach(t => t.stop());
        return true;
      } catch (_) {
        // continue to next fallback
      }
    }
    return false;
  }

  async function listCameras(showAlertOnFail = false) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
      if (showAlertOnFail) {
        alert('Browserul nu poate accesa camerele. Asigură-te că deschizi aplicația prin http://localhost:8080 (nu dublu-click direct pe fișier).');
      }
      return [];
    }

    try {
      // Only ask for permission if no stream is currently active
      if (!stream) {
        await requestTemporaryPermission();
      }

      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter(d => d.kind === 'videoinput');
      const prevSelected = cameraSelect.value || localStorage.getItem('photobooth_last_cam_id') || '';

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
          // Prefer DSLR / Virtual Webcam if multiple cameras exist (e.g. laptop cam + Canon EOS)
          const dslrCam = videoDevices.find(d => /canon|nikon|sony|eos|webcam utility|obs|capture/i.test(d.label || ''));
          cameraSelect.value = dslrCam ? dslrCam.deviceId : videoDevices[0].deviceId;
        }
      } else if (showAlertOnFail) {
        alert('Nu a fost găsită nicio cameră conectată.\n\nVerifică:\n• Cablul USB al camerei\n• EOS Webcam Utility / OBS este pornit\n• Pagina este deschisă pe localhost (http://localhost:8080)');
      }

      return videoDevices;
    } catch (err) {
      console.error('Camera list error', err);
      if (showAlertOnFail) {
        alert('Nu pot citi lista de camere: ' + (err?.message || 'eroare necunoscută'));
      }
      return [];
    }
  }

  async function startCamera(deviceId, isRetry = false) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      alert('Accesul la cameră este blocat de browser!\n\nDeschide aplicația printr-un server local (ex: http://localhost:8080), nu direct cu dublu-click pe fișier (file://).');
      return;
    }

    stopCamera();
    if (!isRetry) reconnectAttempts = 0;

    // If no deviceId was selected yet, refresh device list and pick the best one
    if (!deviceId) {
      const devs = await listCameras(false);
      if (cameraSelect.value) {
        deviceId = cameraSelect.value;
      } else if (devs.length > 0) {
        deviceId = devs[0].deviceId;
      }
    }

    const constraintsList = [];
    if (deviceId) {
      constraintsList.push(
        {
          video: {
            deviceId: { exact: deviceId },
            width: { ideal: 1280, max: 1280 },
            height: { ideal: 720, max: 720 },
            frameRate: { ideal: 24, max: 30 }
          },
          audio: false
        },
        {
          video: {
            deviceId: { exact: deviceId },
            width: { ideal: 960 },
            height: { ideal: 540 },
            frameRate: { ideal: 15, max: 25 }
          },
          audio: false
        },
        {
          video: {
            deviceId: { exact: deviceId },
            width: { ideal: 640 },
            height: { ideal: 480 }
          },
          audio: false
        },
        {
          video: { deviceId: { exact: deviceId } },
          audio: false
        }
      );
    }
    // Generic fallbacks if exact deviceId fails
    constraintsList.push(
      { video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
      { video: true, audio: false }
    );

    let lastError = null;
    for (const constraints of constraintsList) {
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        video.srcObject = stream;

        // Ensure video playback starts cleanly
        try {
          await video.play();
        } catch (_) {}

        await waitForVideoFrames(video, 5000);

        const activeTrack = stream.getVideoTracks()[0];
        const actualId = activeTrack?.getSettings?.().deviceId || deviceId || '';
        currentDeviceId = actualId || null;

        // Refresh labels now that permission is guaranteed
        await listCameras(false);
        if (actualId && Array.from(cameraSelect.options).some(o => o.value === actualId)) {
          cameraSelect.value = actualId;
          localStorage.setItem('photobooth_last_cam_id', actualId);
        }

        startFreezeWatch();

        stream.getVideoTracks().forEach(track => {
          track.onended = () => {
            console.warn('Camera track ended');
            scheduleReconnect();
          };
        });

        reconnectAttempts = 0;
        updateCameraButton(true);
        saveSettings();
        resetIdleTimer();
        updateLivePipelineState();
        return;
      } catch (err) {
        lastError = err;
        console.warn('Constraint failed, trying next...', err.message);
        stopCamera();
      }
    }

    updateCameraButton(false);
    alert(
      'Eroare cameră: ' + (lastError?.message || 'necunoscută') +
      '\n\nVerifică:\n• Aplicația este deschisă pe http://localhost:8080\n• EOS Webcam Utility / OBS este deschis\n• Nicio altă aplicație (Zoom, Meet, Camera Windows) nu blochează camera'
    );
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
          console.warn('Video freeze detected – reconnecting');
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

  let reconnectTimer = null;
  function scheduleReconnect() {
    if (reconnectTimer) return;
    if (reconnectAttempts >= 3) {
      updateCameraButton(false);
      alert('Camera s-a blocat de mai multe ori.\n\n1. Verifică EOS Utility\n2. Deconectează/reconectează cablul USB\n3. Apasă din nou „Pornește cameră”');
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
    if (running) {
      btnStartCamera.textContent = '🔄 Reconectează cameră';
      btnStartCamera.classList.add('primary');
    } else {
      btnStartCamera.textContent = '▶ Pornește cameră';
    }
  }

  if (btnRefreshCameras) {
    btnRefreshCameras.addEventListener('click', () => listCameras(true));
  }

  cameraSelect.addEventListener('change', () => {
    if (cameraSelect.value) {
      localStorage.setItem('photobooth_last_cam_id', cameraSelect.value);
      saveSettings();
      if (stream) {
        startCamera(cameraSelect.value);
      }
    }
  });

  if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
    navigator.mediaDevices.addEventListener('devicechange', () => {
      listCameras(false);
    });
  }

  // ========== OVERLAYS TEXT & LOGO ==========
  function applyTextStyles() {
    [textEvent, textSalon, textDate].forEach(el => {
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
    textEvent.textContent = inputEvent.value || 'Eveniment';
    textSalon.textContent = inputSalon.value || 'Salon';
    textDate.textContent = inputDate.value || 'Data';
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

  inputEvent.addEventListener('input', updateTexts);
  inputSalon.addEventListener('input', updateTexts);
  inputDate.addEventListener('input', updateTexts);

  logoUpload.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      logoImg.src = ev.target.result;
      logoImg.style.display = 'block';
      logoImg.style.top = '5%';
      logoImg.style.right = '5%';
      logoImg.style.left = 'auto';
      logoImg.style.width = '180px';
      logoScale = 1;
      try {
        localStorage.setItem('photobooth_logo_v2', ev.target.result);
      } catch (_) {}
    };
    reader.readAsDataURL(file);
  });

  btnClearLogo.addEventListener('click', () => {
    logoImg.src = '';
    logoImg.style.display = 'none';
    logoUpload.value = '';
    localStorage.removeItem('photobooth_logo_v2');
  });

  // ========== GOOGLE MEET STYLE LIVE BACKGROUND & PRESETS ==========
  function updateLiveSwitchUI() {
    liveBgToggle.checked = liveBgEnabled;
    liveBgLabel.textContent = liveBgEnabled ? 'ON' : 'OFF';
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
      item.title = `Fundal încărcat #${idx + 1}`;

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'custom-bg-del';
      delBtn.textContent = '×';
      delBtn.title = 'Șterge acest fundal';
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        customBackgrounds.splice(idx, 1);
        saveCustomBackgrounds();
        if (activeBgType === 'custom' && Number(activeBgId) === idx) {
          selectBackground('none', 'none');
        } else if (activeBgType === 'custom' && Number(activeBgId) > idx) {
          activeBgId = String(Number(activeBgId) - 1);
          saveSettings();
        }
        renderCustomBackgroundsList();
        highlightActiveBgTile();
      });

      item.addEventListener('click', () => {
        selectBackground('custom', String(idx));
      });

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

      if (type === 'blur') {
        bgImage = null;
      } else if (type === 'preset') {
        bgImage = getPresetCanvas(id);
      } else if (type === 'custom') {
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

  presetBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const preset = btn.dataset.preset;
      if (preset === 'none') {
        selectBackground('none', 'none', false);
      } else if (preset === 'blur') {
        selectBackground('blur', 'blur', true);
      } else {
        selectBackground('preset', preset, true);
      }
    });
  });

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
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        c.getContext('2d').drawImage(tempImg, 0, 0, w, h);
        const compressedUrl = c.toDataURL('image/jpeg', 0.85);

        customBackgrounds.unshift(compressedUrl);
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

  cutModeSelect.addEventListener('change', () => {
    cutMode = cutModeSelect.value;
    gsOptions.classList.toggle('hidden', cutMode !== 'greenscreen');
    saveSettings();
    updateLivePipelineState();
  });

  keyBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      keyBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      gsKeyColor = btn.dataset.key;
      saveSettings();
    });
  });

  gsToleranceSlider.addEventListener('input', () => {
    gsTolerance = parseInt(gsToleranceSlider.value, 10);
    gsToleranceVal.textContent = gsTolerance;
    saveSettings();
  });

  gsSoftSlider.addEventListener('input', () => {
    gsSoft = parseInt(gsSoftSlider.value, 10);
    gsSoftVal.textContent = gsSoft;
    saveSettings();
  });

  // ========== MEDIAPIPE AUTO CUT AI ==========
  async function initAutoCut() {
    if (autocutReady || selfieSegmentation) return;
    if (typeof SelfieSegmentation === 'undefined') {
      autocutStatus.style.display = 'block';
      autocutStatus.textContent = 'Auto Cut AI: librăria nu s-a încărcat (verifică internetul).';
      return;
    }
    try {
      autocutStatus.style.display = 'block';
      autocutStatus.textContent = 'Auto Cut AI: se încarcă modelul live...';
      selfieSegmentation = new SelfieSegmentation({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`
      });
      selfieSegmentation.setOptions({
        modelSelection: 1,
        selfieMode: false
      });
      selfieSegmentation.onResults((results) => {
        latestSegmentationMask = results.segmentationMask;
        isSendingFrame = false;
      });
      await selfieSegmentation.initialize();
      autocutReady = true;
      autocutStatus.textContent = 'Auto Cut AI: activ ✓ (live pe ecran)';
    } catch (err) {
      console.error(err);
      autocutStatus.textContent = 'Auto Cut AI: eroare la încărcare model';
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
    const shouldRenderLive = Boolean(stream) && liveBgEnabled && activeBgType !== 'none';

    if (shouldRenderLive) {
      liveCanvas.classList.remove('hidden');
      if (cutMode === 'autocut') {
        autocutStatus.style.display = 'block';
        initAutoCut();
      } else {
        autocutStatus.style.display = 'none';
      }
      if (!liveRenderRunning) {
        liveRenderRunning = true;
        requestAnimationFrame(liveRenderLoop);
      }
    } else {
      liveRenderRunning = false;
      liveCanvas.classList.add('hidden');
      autocutStatus.style.display = 'none';
    }
  }

  function liveRenderLoop() {
    if (!liveRenderRunning || !stream) return;

    const w = video.videoWidth;
    const h = video.videoHeight;

    if (w > 0 && h > 0) {
      if (liveCanvas.width !== w || liveCanvas.height !== h) {
        liveCanvas.width = w;
        liveCanvas.height = h;
      }

      if (cutMode === 'autocut' && autocutReady && selfieSegmentation && !isSendingFrame) {
        isSendingFrame = true;
        selfieSegmentation.send({ image: video }).catch(() => {
          isSendingFrame = false;
        });
      }

      compositeFrameToContext(liveCtx, w, h);
    }

    requestAnimationFrame(liveRenderLoop);
  }

  function chromaKey(imageData, bgImageData, keyRgb, tolerance, soft) {
    const data = imageData.data;
    const bg = bgImageData.data;
    const len = data.length;
    const [kr, kg, kb] = keyRgb;

    for (let i = 0; i < len; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      const dist = Math.sqrt(
        (r - kr) * (r - kr) +
        (g - kg) * (g - kg) +
        (b - kb) * (b - kb)
      );

      let alpha = 1;
      if (dist < tolerance) {
        alpha = 0;
      } else if (dist < tolerance + soft) {
        alpha = (dist - tolerance) / soft;
      }

      if (alpha < 1) {
        data[i]     = r * alpha + bg[i]     * (1 - alpha);
        data[i + 1] = g * alpha + bg[i + 1] * (1 - alpha);
        data[i + 2] = b * alpha + bg[i + 2] * (1 - alpha);
        data[i + 3] = 255;
      }
    }
    return imageData;
  }

  // ========== EDIT MODE (drag + size) ==========
  btnEditMode.addEventListener('click', () => {
    isEditing = !isEditing;
    document.body.classList.toggle('editing-mode', isEditing);
    [textEvent, textSalon, textDate, logoImg].forEach(el => {
      el.classList.toggle('editing', isEditing);
      el.classList.remove('selected');
    });
    selectedOverlay = null;
    textSizeControls.classList.toggle('hidden', !isEditing);
    btnEditMode.textContent = isEditing
      ? '✅ Dezactivează edit'
      : '✏️ Activează edit (mută + mărime)';
    overlays.style.pointerEvents = isEditing ? 'auto' : 'none';
  });

  function selectOverlay(el) {
    [textEvent, textSalon, textDate, logoImg].forEach(e => e.classList.remove('selected'));
    el.classList.add('selected');
    selectedOverlay = el;
  }

  function changeSize(delta) {
    if (!selectedOverlay) {
      alert('Atinge mai întâi un text sau logo pe ecran ca să-l selectezi.');
      return;
    }
    if (selectedOverlay === logoImg) {
      const currentW = parseFloat(selectedOverlay.style.width) || 180;
      selectedOverlay.style.width = Math.max(40, Math.min(700, currentW * delta)) + 'px';
    } else {
      const current = parseFloat(getComputedStyle(selectedOverlay).fontSize);
      selectedOverlay.style.fontSize = Math.max(14, Math.min(140, current * delta)) + 'px';
    }
  }

  btnSizeMinus.addEventListener('click', () => changeSize(0.85));
  btnSizePlus.addEventListener('click', () => changeSize(1.18));

  function startDrag(e, el) {
    if (!isEditing) return;
    e.preventDefault();
    selectOverlay(el);
    dragTarget = el;
    const rect = el.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    dragOffset.x = clientX - rect.left;
    dragOffset.y = clientY - rect.top;
  }

  function onMove(e) {
    if (!dragTarget) return;
    e.preventDefault();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const parentRect = overlays.getBoundingClientRect();
    let x = clientX - parentRect.left - dragOffset.x;
    let y = clientY - parentRect.top - dragOffset.y;
    x = Math.max(0, Math.min(x, parentRect.width - 50));
    y = Math.max(0, Math.min(y, parentRect.height - 30));
    dragTarget.style.left = x + 'px';
    dragTarget.style.top = y + 'px';
    dragTarget.style.right = 'auto';
    dragTarget.style.bottom = 'auto';
    dragTarget.style.transform = 'none';
  }

  function endDrag() {
    dragTarget = null;
  }

  [textEvent, textSalon, textDate, logoImg].forEach(el => {
    el.addEventListener('mousedown', (e) => startDrag(e, el));
    el.addEventListener('touchstart', (e) => startDrag(e, el), { passive: false });
  });

  window.addEventListener('mousemove', onMove);
  window.addEventListener('touchmove', onMove, { passive: false });
  window.addEventListener('mouseup', endDrag);
  window.addEventListener('touchend', endDrag);

  [textEvent, textSalon, textDate, logoImg].forEach(el => {
    el.addEventListener('wheel', (e) => {
      if (!isEditing) return;
      e.preventDefault();
      const delta = e.deltaY > 0 ? 0.9 : 1.1;
      if (el === logoImg) {
        const currentW = parseFloat(el.style.width) || 180;
        el.style.width = Math.max(40, Math.min(600, currentW * delta)) + 'px';
      } else {
        const current = parseFloat(getComputedStyle(el).fontSize);
        el.style.fontSize = Math.max(12, Math.min(120, current * delta)) + 'px';
      }
    }, { passive: false });
  });

  // ========== TIMER ==========
  timerSlider.addEventListener('input', () => {
    timerSeconds = parseInt(timerSlider.value, 10);
    timerValue.textContent = timerSeconds;
    saveSettings();
  });

  // ========== CAPTURE ==========
  async function captureFrame() {
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w || !h) return null;

    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    // 1. Composite frame (respects liveBgEnabled ON/OFF, blur, preset, custom, autocut, greenscreen)
    compositeFrameToContext(ctx, w, h);

    // 2. Draw overlays (text + logo) on top
    const stageRect = document.getElementById('stage').getBoundingClientRect();
    const scaleX = w / stageRect.width;
    const scaleY = h / stageRect.height;

    function drawText(el) {
      const rect = el.getBoundingClientRect();
      const x = (rect.left - stageRect.left) * scaleX;
      const y = (rect.top - stageRect.top) * scaleY + (parseFloat(getComputedStyle(el).fontSize) * scaleY * 0.8);
      const fontSize = parseFloat(getComputedStyle(el).fontSize) * scaleY;
      const computed = getComputedStyle(el);
      const fontFamily = computed.fontFamily || textFontFamily || 'system-ui, sans-serif';
      const fontStyle = computed.fontStyle === 'italic' ? 'italic ' : '';
      ctx.font = `${fontStyle}bold ${fontSize}px ${fontFamily}`;
      ctx.fillStyle = textColor || computed.color || '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 8 * scaleY;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 2 * scaleY;
      ctx.fillText(el.textContent, x, y);
      ctx.shadowBlur = 0;
    }

    drawText(textEvent);
    drawText(textSalon);
    drawText(textDate);

    if (logoImg.src && logoImg.style.display !== 'none') {
      const rect = logoImg.getBoundingClientRect();
      const lx = (rect.left - stageRect.left) * scaleX;
      const ly = (rect.top - stageRect.top) * scaleY;
      const lw = rect.width * scaleX;
      const lh = rect.height * scaleY;
      ctx.drawImage(logoImg, lx, ly, lw, lh);
    }

    return canvas.toDataURL('image/jpeg', 0.92);
  }

  let isTakingPhoto = false;

  async function takePhoto() {
    if (!stream) {
      alert('Pornește mai întâi camera!');
      return;
    }
    if (isTakingPhoto) return;
    isTakingPhoto = true;

    try {
      resetIdleTimer();
      countdownEl.classList.remove('hidden');
      for (let i = timerSeconds; i > 0; i--) {
        countdownEl.textContent = i;
        await new Promise(r => setTimeout(r, 1000));
      }
      countdownEl.classList.add('hidden');

      flashEl.classList.add('active');
      setTimeout(() => flashEl.classList.remove('active'), 150);

      const dataUrl = await captureFrame();
      if (!dataUrl) return;

      lastCaptureDataUrl = dataUrl;
      const photoMeta = {
        dataUrl,
        timestamp: Date.now(),
        event: inputEvent.value,
        salon: inputSalon.value,
        date: inputDate.value
      };
      photos.push(photoMeta);
      if (photos.length > 50) photos.shift();

      autoDownload(dataUrl, photoMeta);

      resultPhoto.src = dataUrl;
      resultScreen.classList.remove('hidden');
    } finally {
      isTakingPhoto = false;
    }
  }

  function autoDownload(dataUrl, meta) {
    const a = document.createElement('a');
    const name = `PhotoBooth_${(meta.event || 'Event').replace(/\s+/g, '_')}_${new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')}.jpg`;
    a.href = dataUrl;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  btnCapture.addEventListener('click', takePhoto);

  const btnPermanentPhoto = document.getElementById('btn-permanent-photo');
  if (btnPermanentPhoto) {
    btnPermanentPhoto.addEventListener('click', takePhoto);
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const tag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (!resultScreen.classList.contains('hidden')) return;
      if (!slideshow.classList.contains('hidden')) return;
      if (isTakingPhoto) return;

      e.preventDefault();
      takePhoto();
    }
  });

  // ========== RESULT ACTIONS ==========
  btnDownload.addEventListener('click', () => {
    if (lastCaptureDataUrl) {
      autoDownload(lastCaptureDataUrl, {
        event: inputEvent.value,
        salon: inputSalon.value,
        date: inputDate.value
      });
    }
  });

  btnWhatsapp.addEventListener('click', async () => {
    if (!lastCaptureDataUrl) return;
    if (navigator.share && navigator.canShare) {
      try {
        const res = await fetch(lastCaptureDataUrl);
        const blob = await res.blob();
        const file = new File([blob], 'photobooth.jpg', { type: 'image/jpeg' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: inputEvent.value || 'PhotoBooth',
            text: `${inputEvent.value || ''} - ${inputSalon.value || ''} ${inputDate.value || ''}`
          });
          return;
        }
      } catch (err) {
        console.log('Share failed, fallback', err);
      }
    }
    const text = encodeURIComponent(`${inputEvent.value || 'PhotoBooth'}\n${inputSalon.value || ''}\n${inputDate.value || ''}\n(Descarcă poza din galerie)`);
    window.open(`https://wa.me/?text=${text}`, '_blank');
  });

  btnPrint.addEventListener('click', () => {
    const printWin = window.open('', '_blank');
    printWin.document.write(`
      <html><head><title>Print Photo</title>
      <style>
        body { margin:0; display:flex; justify-content:center; align-items:center; height:100vh; }
        img { max-width:100%; max-height:100%; }
        @media print { body { margin:0; } }
      </style></head>
      <body><img src="${lastCaptureDataUrl}" onload="window.print(); setTimeout(()=>window.close(), 500);" /></body></html>
    `);
    printWin.document.close();
  });

  function drawFallbackQrCard(canvasEl, titleText, metaText) {
    const c = canvasEl;
    c.width = 200;
    c.height = 200;
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 200, 200);
    g.strokeStyle = '#111111';
    g.lineWidth = 6;
    g.strokeRect(10, 10, 180, 180);

    // Corner finder squares
    const corners = [[22, 22], [134, 22], [22, 134]];
    corners.forEach(([cx, cy]) => {
      g.fillStyle = '#111111';
      g.fillRect(cx, cy, 44, 44);
      g.fillStyle = '#ffffff';
      g.fillRect(cx + 7, cy + 7, 30, 30);
      g.fillStyle = '#111111';
      g.fillRect(cx + 14, cy + 14, 16, 16);
    });

    // Deterministic pattern from event + date
    const seedStr = `${titleText}|${metaText}`;
    let hash = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      hash ^= seedStr.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    g.fillStyle = '#111111';
    for (let r = 0; r < 7; r++) {
      for (let col = 0; col < 7; col++) {
        const bit = ((hash >>> ((r * 7 + col) % 24)) ^ (r * 3 + col)) & 1;
        if (bit) {
          g.fillRect(76 + col * 7, 76 + r * 7, 5, 5);
        }
      }
    }
  }

  async function uploadPhotoToCloudinary(dataUrl, cName, preset, eventName) {
    const cacheKey = `${cName}|${preset}|${dataUrl.slice(-48)}|${dataUrl.length}`;
    if (uploadedPhotoUrls[cacheKey]) {
      return uploadedPhotoUrls[cacheKey];
    }

    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const formData = new FormData();
    formData.append('file', blob, 'photobooth.jpg');
    formData.append('upload_preset', preset);
    if (eventName) {
      formData.append('context', `event=${eventName}`);
    }

    const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cName)}/image/upload`;
    const response = await fetch(endpoint, {
      method: 'POST',
      body: formData
    });

    if (!response.ok) {
      throw new Error(`Cloudinary HTTP ${response.status}`);
    }

    const json = await response.json();
    if (!json.secure_url) {
      throw new Error('Nu am primit secure_url de la Cloudinary');
    }

    uploadedPhotoUrls[cacheKey] = json.secure_url;
    return json.secure_url;
  }

  function renderQrPayload(payloadText, captionMain, captionSub) {
    if (qrCaption) qrCaption.textContent = captionMain;
    if (qrSubcaption) qrSubcaption.textContent = captionSub;

    if (typeof QRCode !== 'undefined' && QRCode.toCanvas) {
      QRCode.toCanvas(qrCanvas, payloadText, { width: 200, margin: 2 }, (err) => {
        if (err) {
          drawFallbackQrCard(qrCanvas, captionMain, captionSub);
        }
        qrModal.classList.remove('hidden');
      });
    } else {
      drawFallbackQrCard(qrCanvas, captionMain, captionSub);
      qrModal.classList.remove('hidden');
    }
  }

  let isUploadingQr = false;

  btnQr.addEventListener('click', async () => {
    if (!lastCaptureDataUrl || isUploadingQr) return;
    if (!qrModal.classList.contains('hidden')) {
      qrModal.classList.add('hidden');
      return;
    }

    const ev = inputEvent.value || 'Event PhotoBooth';
    const sal = inputSalon.value || '';
    const dt = inputDate.value || '';
    const cName = inputCloudName ? inputCloudName.value.trim() : cloudName;
    const preset = inputUploadPreset ? inputUploadPreset.value.trim() : uploadPreset;

    if (cName && preset) {
      isUploadingQr = true;
      const prevBtnText = btnQr.textContent;
      btnQr.textContent = '⏳ Încarc QR...';
      try {
        const photoUrl = await uploadPhotoToCloudinary(lastCaptureDataUrl, cName, preset, ev);
        renderQrPayload(
          photoUrl,
          ev,
          'Scanează cu telefonul pentru a deschide și salva poza.'
        );
      } catch (err) {
        console.warn('Cloudinary upload error:', err);
        const fallbackPayload = `PhotoBooth
${ev}
${sal}
${dt}
Fișier salvat local în Downloads.`;
        renderQrPayload(
          fallbackPayload,
          ev,
          'Upload Cloudinary eșuat (verifică Cloud Name / Unsigned Preset). Cod local afișat.'
        );
      } finally {
        btnQr.textContent = prevBtnText;
        isUploadingQr = false;
      }
      return;
    }

    const localPayload = `PhotoBooth
${ev}
${sal}
${dt}
Fișier salvat local în Downloads.`;
    renderQrPayload(
      localPayload,
      ev,
      'Mod local: completează Cloud Name și Unsigned Preset pentru link foto pe telefon.'
    );
  });

  btnCloseQr.addEventListener('click', () => qrModal.classList.add('hidden'));

  btnRetake.addEventListener('click', () => {
    resultScreen.classList.add('hidden');
    qrModal.classList.add('hidden');
    resetIdleTimer();
  });

  btnDone.addEventListener('click', () => {
    resultScreen.classList.add('hidden');
    qrModal.classList.add('hidden');
    resetIdleTimer();
  });

  // ========== PANEL SHOW / HIDE ==========
  btnHidePanel.addEventListener('click', () => {
    controlPanel.classList.add('hidden-panel');
    btnShowPanel.classList.remove('hidden');
  });

  btnShowPanel.addEventListener('click', () => {
    controlPanel.classList.remove('hidden-panel');
    btnShowPanel.classList.add('hidden');
    resetIdleTimer();
  });

  // ========== FULLSCREEN ==========
  btnFullscreen.addEventListener('click', () => {
    const el = document.documentElement;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.() || el.webkitRequestFullscreen?.();
    } else {
      document.exitFullscreen?.() || document.webkitExitFullscreen?.();
    }
  });

  // ========== IDLE + SLIDESHOW ==========
  function resetIdleTimer() {
    clearTimeout(idleTimer);
    stopSlideshow();
    idleHint.classList.add('hidden');
    if (photos.length === 0) return;
    idleTimer = setTimeout(() => {
      startSlideshow();
    }, 15000);
  }

  function startSlideshow() {
    if (photos.length === 0) return;
    slideshow.classList.remove('hidden');
    slideIndex = 0;
    showSlide();
    slideshowInterval = setInterval(() => {
      slideIndex = (slideIndex + 1) % photos.length;
      showSlide();
    }, 4000);
  }

  function showSlide() {
    const p = photos[slideIndex];
    slideImg.style.opacity = 0;
    setTimeout(() => {
      slideImg.src = p.dataUrl;
      slideCaption.textContent = `${p.event || ''} • ${p.salon || ''} • ${p.date || ''}`;
      slideImg.style.opacity = 1;
    }, 300);
  }

  function stopSlideshow() {
    clearInterval(slideshowInterval);
    slideshow.classList.add('hidden');
  }

  ['click', 'touchstart', 'mousemove', 'keydown'].forEach(evt => {
    document.addEventListener(evt, () => {
      if (!resultScreen.classList.contains('hidden')) return;
      resetIdleTimer();
    }, { passive: true });
  });

  slideshow.addEventListener('click', () => {
    stopSlideshow();
    resetIdleTimer();
  });

  if (inputCloudName) {
    inputCloudName.addEventListener('input', () => {
      cloudName = inputCloudName.value.trim();
      saveSettings();
    });
  }

  if (inputUploadPreset) {
    inputUploadPreset.addEventListener('input', () => {
      uploadPreset = inputUploadPreset.value.trim();
      saveSettings();
    });
  }

  // ========== INIT & RESTORE SAVED STATE ==========
  btnStartCamera.addEventListener('click', () => {
    const id = cameraSelect.value;
    startCamera(id || undefined);
  });

  function restoreSavedState() {
    try {
      const savedCustom = JSON.parse(localStorage.getItem('photobooth_custom_bgs_v2') || '[]');
      if (Array.isArray(savedCustom)) {
        customBackgrounds = savedCustom;
      }
      const legacyBg = localStorage.getItem('photobooth_bg');
      if (legacyBg && customBackgrounds.length === 0) {
        customBackgrounds.push(legacyBg);
        saveCustomBackgrounds();
      }
    } catch (_) {}

    renderCustomBackgroundsList();

    const savedLogo = localStorage.getItem('photobooth_logo_v2');
    if (savedLogo) {
      logoImg.src = savedLogo;
      logoImg.style.display = 'block';
      logoImg.style.top = '5%';
      logoImg.style.right = '5%';
      logoImg.style.left = 'auto';
      logoImg.style.width = '180px';
    }

    const today = new Date().toLocaleDateString('ro-RO');
    inputDate.value = today;

    try {
      const raw = localStorage.getItem('photobooth_settings_v2');
      if (raw) {
        const s = JSON.parse(raw);
        if (s.event !== undefined) inputEvent.value = s.event;
        if (s.salon !== undefined) inputSalon.value = s.salon;
        if (s.date) inputDate.value = s.date;

        if (s.timerSeconds) {
          timerSeconds = s.timerSeconds;
          timerSlider.value = timerSeconds;
          timerValue.textContent = timerSeconds;
        }

        if (s.textFontFamily) {
          textFontFamily = s.textFontFamily;
        }

        if (s.textColor) {
          textColor = s.textColor;
        }

        if (s.cloudName) {
          cloudName = s.cloudName;
          if (inputCloudName) inputCloudName.value = cloudName;
        }

        if (s.uploadPreset) {
          uploadPreset = s.uploadPreset;
          if (inputUploadPreset) inputUploadPreset.value = uploadPreset;
        }

        if (s.cutMode) {
          cutMode = s.cutMode;
          cutModeSelect.value = cutMode;
          gsOptions.classList.toggle('hidden', cutMode !== 'greenscreen');
        }

        if (s.gsKeyColor) {
          gsKeyColor = s.gsKeyColor;
          keyBtns.forEach(b => b.classList.toggle('active', b.dataset.key === gsKeyColor));
        }

        if (s.gsTolerance) {
          gsTolerance = s.gsTolerance;
          gsToleranceSlider.value = gsTolerance;
          gsToleranceVal.textContent = gsTolerance;
        }

        if (s.gsSoft !== undefined) {
          gsSoft = s.gsSoft;
          gsSoftSlider.value = gsSoft;
          gsSoftVal.textContent = gsSoft;
        }

        if (s.activeBgType && s.activeBgId !== undefined) {
          liveBgEnabled = Boolean(s.liveBgEnabled);
          selectBackground(s.activeBgType, s.activeBgId, liveBgEnabled);
        }
      }
    } catch (e) {
      console.warn('Restore settings error', e);
    }

    updateTexts();
    updateLiveSwitchUI();
    highlightActiveBgTile();
  }

  restoreSavedState();

  // Detect cameras on startup
  listCameras(false);

  if ('wakeLock' in navigator) {
    navigator.wakeLock.request('screen').catch(() => {});
  }

  resetIdleTimer();
})();
