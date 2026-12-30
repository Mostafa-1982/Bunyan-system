import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const logoFullSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <!-- Gradients -->
    <radialGradient id="darkBg" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#2a3038" />
      <stop offset="70%" stop-color="#14181d" />
      <stop offset="100%" stop-color="#090b0d" />
    </radialGradient>
    <linearGradient id="rimGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#c5cdd8" />
      <stop offset="25%" stop-color="#6e7885" />
      <stop offset="50%" stop-color="#eaf0f8" />
      <stop offset="75%" stop-color="#464d57" />
      <stop offset="100%" stop-color="#9aa4b2" />
    </linearGradient>
    <linearGradient id="ropeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#dce3ec" />
      <stop offset="50%" stop-color="#555f6d" />
      <stop offset="100%" stop-color="#b8c2cf" />
    </linearGradient>
    <linearGradient id="metalSilver" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#ffffff" />
      <stop offset="35%" stop-color="#d6dde6" />
      <stop offset="60%" stop-color="#8c97a5" />
      <stop offset="100%" stop-color="#5a6370" />
    </linearGradient>
    <linearGradient id="ribbonGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#707a88" />
      <stop offset="20%" stop-color="#cfd7e2" />
      <stop offset="50%" stop-color="#ffffff" />
      <stop offset="80%" stop-color="#cfd7e2" />
      <stop offset="100%" stop-color="#707a88" />
    </linearGradient>
    <filter id="dropShadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#000000" flood-opacity="0.8" />
    </filter>
    <filter id="bevel3d" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="2" dy="4" stdDeviation="2" flood-color="#000000" flood-opacity="0.9" />
    </filter>

    <path id="textArchFull" d="M 75 256 A 181 181 0 0 1 437 256" fill="none" />
  </defs>

  <!-- Outer Hammered Rim -->
  <circle cx="256" cy="256" r="248" fill="url(#rimGrad)" filter="url(#dropShadow)" />
  <circle cx="256" cy="256" r="236" fill="#1e242b" />
  <circle cx="256" cy="256" r="232" fill="none" stroke="url(#ropeGrad)" stroke-width="12" stroke-dasharray="8 6" />

  <!-- Inner Plate -->
  <circle cx="256" cy="256" r="218" fill="url(#darkBg)" stroke="url(#rimGrad)" stroke-width="6" />
  <circle cx="256" cy="256" r="195" fill="none" stroke="#374151" stroke-width="2" opacity="0.6" />

  <!-- Arch Text -->
  <text font-family="'Cinzel', 'Times New Roman', serif" font-weight="700" font-size="20" fill="url(#metalSilver)" letter-spacing="4.5">
    <textPath href="#textArchFull" startOffset="50%" text-anchor="middle">
      MOSTAFA BUSINESS ADMINISTRATION
    </textPath>
  </text>

  <!-- Central 3D 'M' -->
  <g transform="translate(256, 230) scale(1.15)" filter="url(#bevel3d)">
    <!-- Shadow / extrusion base -->
    <path d="M -80 40 L -80 -70 L -45 -70 L 0 0 L 45 -70 L 80 -70 L 80 40 L 52 40 L 52 -25 L 18 28 L -18 28 L -52 -25 L -52 40 Z" fill="#20262e" />
    <!-- Main Face -->
    <path d="M -78 38 L -78 -68 L -47 -68 L 0 -2 L 47 -68 L 78 -68 L 78 38 L 54 38 L 54 -20 L 20 30 L -20 30 L -54 -20 L -54 38 Z" fill="url(#metalSilver)" />
    <!-- Chiseled highlights -->
    <polygon points="-78,-68 -47,-68 0,-2 -20,30 -54,-20" fill="#ffffff" opacity="0.3" />
    <polygon points="78,-68 47,-68 0,-2 20,30 54,-20" fill="#222831" opacity="0.4" />
  </g>

  <!-- Stars under M -->
  <g fill="url(#metalSilver)" filter="url(#bevel3d)">
    <!-- Center star -->
    <path d="M 256 312 L 260 324 L 273 324 L 262 332 L 266 344 L 256 336 L 246 344 L 250 332 L 239 324 L 252 324 Z" />
    <!-- Left star -->
    <path transform="translate(216, 322) scale(0.75)" d="M 0 -12 L 3.5 -3.5 L 12.5 -3.5 L 5 2.5 L 8 11.5 L 0 6 L -8 11.5 L -5 2.5 L -12.5 -3.5 L -3.5 -3.5 Z" />
    <!-- Right star -->
    <path transform="translate(296, 322) scale(0.75)" d="M 0 -12 L 3.5 -3.5 L 12.5 -3.5 L 5 2.5 L 8 11.5 L 0 6 L -8 11.5 L -5 2.5 L -12.5 -3.5 L -3.5 -3.5 Z" />
  </g>

  <!-- Ribbon Banner -->
  <g transform="translate(256, 385)">
    <!-- Ribbon ribbon folds -->
    <path d="M -160 0 C -120 -15 -60 -20 0 -20 C 60 -20 120 -15 160 0 L 145 28 C 110 16 60 10 0 10 C -60 10 -110 16 -145 28 Z" fill="url(#ribbonGrad)" filter="url(#dropShadow)" />
    <!-- Ribbon ends -->
    <polygon points="-160,0 -185,-12 -175,18 -145,28" fill="#5a6370" />
    <polygon points="160,0 185,-12 175,18 145,28" fill="#5a6370" />
    <!-- Year '2026' -->
    <text y="2" text-anchor="middle" font-family="'Cinzel', 'Times New Roman', serif" font-weight="900" font-size="28" fill="#1a202c" letter-spacing="6">
      2026
    </text>
  </g>
</svg>
`;

const logoIconSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <radialGradient id="iconDarkBg" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#242b33" />
      <stop offset="80%" stop-color="#12161b" />
      <stop offset="100%" stop-color="#0a0c0f" />
    </radialGradient>
    <linearGradient id="iconRim" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#d4dbe4" />
      <stop offset="30%" stop-color="#697380" />
      <stop offset="50%" stop-color="#f0f4f9" />
      <stop offset="80%" stop-color="#4c5460" />
      <stop offset="100%" stop-color="#9aa4b2" />
    </linearGradient>
    <linearGradient id="silverM" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#ffffff" />
      <stop offset="30%" stop-color="#e2e8f0" />
      <stop offset="65%" stop-color="#94a3b8" />
      <stop offset="100%" stop-color="#475569" />
    </linearGradient>
    <filter id="iconShadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="5" stdDeviation="5" flood-color="#000000" flood-opacity="0.85" />
    </filter>
    <path id="textArchIcon" d="M 85 256 A 171 171 0 0 1 427 256" fill="none" />
  </defs>

  <!-- Outer Polished Rim -->
  <circle cx="256" cy="256" r="246" fill="url(#iconRim)" filter="url(#iconShadow)" />
  <circle cx="256" cy="256" r="230" fill="#181e25" />
  <circle cx="256" cy="256" r="222" fill="url(#iconDarkBg)" stroke="url(#iconRim)" stroke-width="4" />
  <circle cx="256" cy="256" r="192" fill="none" stroke="#334155" stroke-width="2" />

  <!-- Arch Text -->
  <text font-family="'Cinzel', 'Times New Roman', serif" font-weight="700" font-size="20" fill="url(#silverM)" letter-spacing="4">
    <textPath href="#textArchIcon" startOffset="50%" text-anchor="middle">
      MOSTAFA BUSINESS ADMINISTRATION
    </textPath>
  </text>

  <!-- Side Star badges -->
  <g fill="url(#silverM)" filter="url(#iconShadow)">
    <polygon points="58,252 62,260 71,260 64,266 67,274 58,269 50,274 53,266 46,260 55,260" />
    <polygon points="454,252 458,260 467,260 460,266 463,274 454,269 446,274 449,266 442,260 451,260" />
  </g>

  <!-- Large Slab-Serif 3D M -->
  <g transform="translate(256, 252)" filter="url(#iconShadow)">
    <!-- Base Extrusion -->
    <path d="M -115 85 L -65 85 L -65 72 L -82 72 L -82 -60 L -65 -60 L -65 -72 L -115 -72 L -115 -60 L -98 -60 L -98 72 L -115 72 Z" fill="#1e293b" />
    <path d="M 65 85 L 115 85 L 115 72 L 98 72 L 98 -60 L 115 -60 L 115 -72 L 65 -72 L 65 -60 L 82 -60 L 82 72 L 65 72 Z" fill="#1e293b" />
    
    <!-- Central M Body (Slab Serif Heavy M) -->
    <path d="
      M -110 80 L -70 80 L -70 70 L -85 70 L -85 -55 L -70 -55 L -70 -65 L -110 -65 L -110 -55 L -95 -55 L -95 70 L -110 70 Z
      M 70 80 L 110 80 L 110 70 L 95 70 L 95 -55 L 110 -55 L 110 -65 L 70 -65 L 70 -55 L 85 -55 L 85 70 L 70 70 Z
      M -85 -45 L -2 60 L 2 60 L 85 -45 L 85 -60 L 70 -60 L 0 35 L -70 -60 L -85 -60 Z
    " fill="url(#silverM)" />

    <!-- 3D Bevel Facets -->
    <path d="M -85 -45 L 0 35 L -2 60 Z" fill="#ffffff" opacity="0.35" />
    <path d="M 85 -45 L 0 35 L 2 60 Z" fill="#0f172a" opacity="0.45" />
  </g>

  <!-- Bottom Stars and Year -->
  <g fill="url(#silverM)" filter="url(#iconShadow)">
    <polygon points="165,415 169,425 180,425 171,432 174,442 165,436 156,442 159,432 150,425 161,425" transform="scale(0.8) translate(38, 90)" />
    <text x="256" y="440" text-anchor="middle" font-family="'Cinzel', 'Times New Roman', serif" font-weight="900" font-size="34" fill="url(#silverM)" letter-spacing="8">
      2026
    </text>
    <polygon points="345,415 349,425 360,425 351,432 354,442 345,436 336,442 339,432 330,425 341,425" transform="scale(0.8) translate(80, 90)" />
  </g>
</svg>
`;

async function run() {
  const imgDir = path.resolve(process.cwd(), 'src/assets/images');
  const pubDir = path.resolve(process.cwd(), 'public');

  if (!fs.existsSync(imgDir)) fs.mkdirSync(imgDir, { recursive: true });
  if (!fs.existsSync(pubDir)) fs.mkdirSync(pubDir, { recursive: true });

  const fullSvgBuffer = Buffer.from(logoFullSvg);
  const iconSvgBuffer = Buffer.from(logoIconSvg);

  // 1. logo-full.png in src/assets/images
  await sharp(fullSvgBuffer)
    .resize(512, 512)
    .png()
    .toFile(path.join(imgDir, 'logo-full.png'));
  console.log('Saved src/assets/images/logo-full.png');

  // 2. logo-icon.png in src/assets/images
  await sharp(iconSvgBuffer)
    .resize(512, 512)
    .png()
    .toFile(path.join(imgDir, 'logo-icon.png'));
  console.log('Saved src/assets/images/logo-icon.png');

  // 3. PWA icons in public/
  await sharp(iconSvgBuffer)
    .resize(192, 192)
    .png()
    .toFile(path.join(pubDir, 'pwa-192x192.png'));

  await sharp(iconSvgBuffer)
    .resize(512, 512)
    .png()
    .toFile(path.join(pubDir, 'pwa-512x512.png'));

  // Maskable with safe margin padding (12% margin around)
  await sharp(iconSvgBuffer)
    .resize(400, 400)
    .extend({
      top: 56,
      bottom: 56,
      left: 56,
      right: 56,
      background: '#0a0c0f',
    })
    .png()
    .toFile(path.join(pubDir, 'pwa-maskable-512x512.png'));

  await sharp(iconSvgBuffer)
    .resize(180, 180)
    .png()
    .toFile(path.join(pubDir, 'apple-touch-icon.png'));

  // Also write to public/ directory for direct static serving
  await sharp(fullSvgBuffer)
    .resize(512, 512)
    .png()
    .toFile(path.join(pubDir, 'logo-full.png'));

  await sharp(iconSvgBuffer)
    .resize(512, 512)
    .png()
    .toFile(path.join(pubDir, 'logo-icon.png'));

  await sharp(iconSvgBuffer)
    .resize(64, 64)
    .png()
    .toFile(path.join(pubDir, 'favicon.png'));

  // Also write SVG copies
  fs.writeFileSync(path.join(imgDir, 'logo-full.svg'), logoFullSvg);
  fs.writeFileSync(path.join(imgDir, 'logo-icon.svg'), logoIconSvg);
  fs.writeFileSync(path.join(pubDir, 'icon.svg'), logoIconSvg);

  console.log('All image assets created successfully!');
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
