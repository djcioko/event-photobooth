# Event PhotoBooth – Aplicație Kiosk pentru Evenimente

Aplicație web Photo Booth optimizată pentru tabletă touch (Panasonic etc.), stativ boxe + cameră (Nikon/Sony în mod webcam sau capture card) + imprimantă USB/WiFi.

## Caracteristici

- **Selectare cameră** dispozitiv (enumerateDevices)
- **Control Board** (jos-stânga):
  - Nume eveniment, nume salon/locație, data
  - Upload PNG/JPG logo scalabil + poziționabil
  - **Green Screen / Fundal personalizat** – încarci fundalul cu o zi înainte (se salvează automat în localStorage)
  - Toggle Green Screen + culoare cheie (verde / albastru) + sensibilitate + soft edge
  - Timer 1–10 secunde (slider)
  - Mod **Edit Layout**: drag & scale pe texte + logo
  - Buton **Ascunde** setări
- **Buton albastru Fullscreen** (dreapta-jos)
- **Captură** cu countdown + flash
- **După poză**:
  - Descărcare automată în folderul Downloads (nume: `PhotoBooth_Eveniment_YYYY-MM-DD...jpg`)
  - Share WhatsApp (Web Share API pe tablete Android/iOS, altfel fallback text)
  - Print (deschide dialog imprimantă – selectezi imprimanta)
  - QR Code (text cu detalii eveniment – pentru share real trebuie upload cloud)
  - Refă / Gata
- **Idle 15 secunde** → Slideshow fullscreen cu pozele realizate (atinge ecranul ca să ieși)
- Optimizat touch, fără zoom, wake-lock ecran

## Cum rulezi

### 1. Local (cel mai simplu)

```bash
# Clone / download
cd event-photobooth

# Orice server static (obligatoriu pentru getUserMedia pe unele browsere)
# Python:
python -m http.server 8080

# sau Node:
npx serve .

# Deschide pe tabletă: http://IP-ul-tabletei:8080
```

### 2. GitHub Pages

1. Creezi repo nou pe GitHub
2. Urcă folderul `event-photobooth`
3. Settings → Pages → Source: main branch / root
4. Accesezi `https://username.github.io/repo-name`

### 3. Kiosk pe tabletă Panasonic / Android

- Chrome / Edge → deschide URL-ul
- Adaugă pe ecran principal (Add to Home Screen) → rulează aproape fullscreen
- Activează **Fullscreen** din butonul albastru
- Ascunde control panel cu butonul „Ascunde”
- Conectează imprimanta (USB sau WiFi) și seteaz-o default sau selecteaz-o la print
- Pentru cameră externă (Nikon/Sony):
  - Activează **Webcam mode / USB streaming** pe cameră
  - Sau folosește un HDMI capture card
  - Alege camera din lista din Control Board

## Structură

```
event-photobooth/
├── index.html
├── css/styles.css
├── js/app.js
├── assets/          (poți pune logo default)
└── README.md
```

## Limitări & note practice

| Feature              | Status / Notă |
|----------------------|---------------|
| Cameră externă       | Da, prin enumerateDevices (trebuie webcam mode) |
| Print                | Folosește dialogul browserului – selectezi imprimanta |
| Descărcare automată  | Da, în Downloads. Pentru folder prestabilit absolut pe tabletă e nevoie de File System Access API (suport limitat) sau app nativă |
| WhatsApp image       | Web Share API (funcționează pe Android Chrome) |
| QR Code              | Generează QR cu text eveniment. Pentru link real la poză → trebuie server/cloud (Firebase, Cloudinary etc.) |
| Slideshow            | Doar pozele din sesiunea curentă (în memorie) |
| Overlay free-form    | Drag + wheel scale în mod Edit |

## Extensii recomandate (dacă vrei mai departe)

1. **Backend simplu** (Node/Express sau Firebase) pentru upload poze + QR cu URL real
2. **File System Access API** – alegi folder o dată și salvezi direct acolo
3. **Print silent** – pe Windows/Android cu app wrapper (Electron / Capacitor)
4. **Mai multe cadre** – layout-uri strip 2/4 poze
5. **PWA** – manifest + service worker pentru offline + instalare

## Licență

MIT – folosește liber la evenimente, comerciale sau personale.

---

**Autor setup**: Grok (xAI) – construit conform specificațiilor tale (control board, hide, timer fader, slideshow 15s, share, print, QR, auto-download, free-form scalable elements).
