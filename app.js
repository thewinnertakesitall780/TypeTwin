const QUICK_FONT_CATALOG = [
  { family: "Abril Fatface", category: "display" },
  { family: "Alegreya", category: "serif" },
  { family: "Archivo", category: "sans-serif" },
  { family: "Arvo", category: "serif" },
  { family: "Asap", category: "sans-serif" },
  { family: "Barlow", category: "sans-serif" },
  { family: "Bitter", category: "serif" },
  { family: "Bricolage Grotesque", category: "display" },
  { family: "Cabin", category: "sans-serif" },
  { family: "Cardo", category: "serif" },
  { family: "Cormorant Garamond", category: "serif" },
  { family: "Crimson Pro", category: "serif" },
  { family: "DM Sans", category: "sans-serif" },
  { family: "Domine", category: "serif" },
  { family: "EB Garamond", category: "serif" },
  { family: "Exo 2", category: "sans-serif" },
  { family: "Figtree", category: "sans-serif" },
  { family: "Fraunces", category: "serif" },
  { family: "IBM Plex Sans", category: "sans-serif" },
  { family: "IBM Plex Serif", category: "serif" },
  { family: "Inconsolata", category: "monospace" },
  { family: "Inter", category: "sans-serif" },
  { family: "Josefin Sans", category: "sans-serif" },
  { family: "Karla", category: "sans-serif" },
  { family: "Lato", category: "sans-serif" },
  { family: "Lexend", category: "sans-serif" },
  { family: "Libre Baskerville", category: "serif" },
  { family: "Libre Franklin", category: "sans-serif" },
  { family: "Lora", category: "serif" },
  { family: "Manrope", category: "sans-serif" },
  { family: "Merriweather", category: "serif" },
  { family: "Montserrat", category: "sans-serif" },
  { family: "Mulish", category: "sans-serif" },
  { family: "Newsreader", category: "serif" },
  { family: "Noto Sans", category: "sans-serif" },
  { family: "Noto Serif", category: "serif" },
  { family: "Nunito", category: "sans-serif" },
  { family: "Outfit", category: "sans-serif" },
  { family: "Overpass", category: "sans-serif" },
  { family: "Playfair Display", category: "serif" },
  { family: "Plus Jakarta Sans", category: "sans-serif" },
  { family: "Poppins", category: "sans-serif" },
  { family: "Prompt", category: "sans-serif" },
  { family: "PT Sans", category: "sans-serif" },
  { family: "PT Serif", category: "serif" },
  { family: "Public Sans", category: "sans-serif" },
  { family: "Quicksand", category: "sans-serif" },
  { family: "Raleway", category: "sans-serif" },
  { family: "Roboto", category: "sans-serif" },
  { family: "Roboto Condensed", category: "sans-serif" },
  { family: "Roboto Mono", category: "monospace" },
  { family: "Rubik", category: "sans-serif" },
  { family: "Source Sans 3", category: "sans-serif" },
  { family: "Source Serif 4", category: "serif" },
  { family: "Space Grotesk", category: "sans-serif" },
  { family: "Spectral", category: "serif" },
  { family: "Syne", category: "display" },
  { family: "Urbanist", category: "sans-serif" },
  { family: "Work Sans", category: "sans-serif" },
  { family: "Caveat", category: "handwriting" },
  { family: "Cormorant Infant", category: "serif" },
  { family: "Azeret Mono", category: "monospace" }
];

const NORMALIZED_WIDTH = 220;
const NORMALIZED_HEIGHT = 96;
const PREVIEW_MAX_WIDTH = 960;
const PREVIEW_MAX_HEIGHT = 620;
const FONT_LOAD_CACHE = new Map();
const FONT_STYLESHEET_CACHE = new Map();
const GOOGLE_FONTS_URL_LIMIT = 1800;
const EMBEDDED_CATALOG = window.TYPE_TWIN_GOOGLE_FONTS_CATALOG || null;

const imageUpload = document.querySelector("#imageUpload");
const sampleTextInput = document.querySelector("#sampleText");
const catalogMode = document.querySelector("#catalogMode");
const resultCount = document.querySelector("#resultCount");
const matchButton = document.querySelector("#matchButton");
const resetCropButton = document.querySelector("#resetCropButton");
const previewCanvas = document.querySelector("#previewCanvas");
const resultsList = document.querySelector("#resultsList");
const statusText = document.querySelector("#statusText");

const previewContext = previewCanvas.getContext("2d");

const state = {
  image: null,
  imageUrl: null,
  displayRect: null,
  cropRect: null,
  dragStart: null,
  dragging: false,
  comparing: false,
  officialCatalogPromise: null
};

imageUpload.addEventListener("change", handleImageUpload);
matchButton.addEventListener("click", compareFonts);
resetCropButton.addEventListener("click", resetCrop);
previewCanvas.addEventListener("pointerdown", startCropDrag);
previewCanvas.addEventListener("pointermove", updateCropDrag);
window.addEventListener("pointerup", finishCropDrag);

drawEmptyStage();

async function handleImageUpload(event) {
  const [file] = event.target.files || [];
  if (!file) {
    return;
  }

  try {
    if (state.imageUrl) {
      URL.revokeObjectURL(state.imageUrl);
    }

    const objectUrl = URL.createObjectURL(file);
    const image = await loadImage(objectUrl);
    state.image = image;
    state.imageUrl = objectUrl;
    state.displayRect = getDisplayRect(image.width, image.height);
    state.cropRect = getDefaultCrop();
    renderPreview();
    setStatus("Image loaded. Drag a crop box over the text and run a comparison.");
  } catch (error) {
    setStatus(error.message);
  }
}

function resetCrop() {
  if (!state.image) {
    setStatus("Upload an image before resetting the crop.");
    return;
  }

  state.cropRect = getDefaultCrop();
  renderPreview();
  setStatus("Crop reset. Adjust the box if needed, then compare again.");
}

function startCropDrag(event) {
  if (!state.image || !state.displayRect) {
    return;
  }

  const point = getCanvasPoint(event);
  if (!pointInsideRect(point, state.displayRect)) {
    return;
  }

  state.dragging = true;
  state.dragStart = point;
  state.cropRect = { x: point.x, y: point.y, width: 1, height: 1 };
  renderPreview();
}

function updateCropDrag(event) {
  if (!state.dragging || !state.dragStart) {
    return;
  }

  const point = clampPointToRect(getCanvasPoint(event), state.displayRect);
  const start = state.dragStart;
  state.cropRect = normalizeRect({
    x: start.x,
    y: start.y,
    width: point.x - start.x,
    height: point.y - start.y
  });
  renderPreview();
}

function finishCropDrag() {
  if (!state.dragging) {
    return;
  }

  state.dragging = false;
  state.dragStart = null;

  if (!state.cropRect || state.cropRect.width < 8 || state.cropRect.height < 8) {
    state.cropRect = getDefaultCrop();
  }

  renderPreview();
}

async function compareFonts() {
  if (state.comparing) {
    return;
  }

  if (!state.image || !state.cropRect) {
    setStatus("Upload an image and set a crop before comparing.");
    return;
  }

  const sampleText = sampleTextInput.value.trim();
  if (!sampleText) {
    setStatus("Enter the text shown in the screenshot before comparing.");
    sampleTextInput.focus();
    return;
  }

  state.comparing = true;
  matchButton.disabled = true;

  try {
    setStatus("Preparing the cropped sample...");

    const targetCanvas = buildCroppedCanvas();
    const targetSignature = createSignatureFromCanvas(targetCanvas);
    if (!targetSignature) {
      throw new Error("I could not isolate the text from that crop. Try a tighter selection with higher contrast.");
    }

    const families = await getSelectedCatalog();

    if (!families.length) {
      throw new Error("The selected catalog produced an empty font set.");
    }

    setStatus(`Loading ${families.length} Google Fonts and comparing variants...`);

    const comparisons = [];
    const batches = chunkCatalog(families, 24);
    let comparedCount = 0;
    for (const batch of batches) {
      const preparedBatch = batch
        .map((font) => ({
          ...font,
          matchVariants: getCandidateVariants(font)
        }))
        .filter((font) => font.matchVariants.length);

      const loadedVariantSet = await loadGoogleFontsBatch(preparedBatch);

      for (const font of preparedBatch) {
        let bestVariant = null;
        let bestScore = Number.POSITIVE_INFINITY;

        for (const variant of font.matchVariants) {
          if (!loadedVariantSet.has(getFontVariantCacheKey(font.family, variant))) {
            continue;
          }

          const candidateCanvas = renderFontSample(sampleText, font.family, variant);
          const candidateSignature = createSignatureFromCanvas(candidateCanvas);
          if (!candidateSignature) {
            continue;
          }

          const score = scoreSignatureMatch(targetSignature, candidateSignature);
          if (score < bestScore) {
            bestScore = score;
            bestVariant = variant;
          }
        }

        if (!bestVariant) {
          continue;
        }

        comparisons.push({ ...font, score: bestScore, bestVariant });
      }

      comparedCount += batch.length;
      setStatus(`Compared ${Math.min(comparedCount, families.length)} of ${families.length} fonts...`);
      await nextFrame();
    }

    if (!comparisons.length) {
      throw new Error("No font samples could be rendered. Check that Google Fonts is reachable in your browser.");
    }

    comparisons.sort((left, right) => left.score - right.score);
    renderResults(comparisons.slice(0, Number(resultCount.value)), sampleText);
    setStatus("Comparison finished. Copy a family name into Google Slides to try it there.");
  } catch (error) {
    resultsList.innerHTML = `<div class="empty-state">${escapeHtml(error.message)}</div>`;
    setStatus(error.message);
  } finally {
    state.comparing = false;
    matchButton.disabled = false;
  }
}

async function getSelectedCatalog() {
  const payload = await loadOfficialCatalog();

  if (catalogMode.value === "quick") {
    const quickFamilySet = new Set(QUICK_FONT_CATALOG.map((font) => font.family));
    const quickCategoryMap = new Map(QUICK_FONT_CATALOG.map((font) => [font.family, font.category]));
    return payload.families
      .filter((font) => quickFamilySet.has(font.family))
      .map((font) => ({
        ...font,
        category: quickCategoryMap.get(font.family) || font.category,
        sourceLabel: "Quick shortlist"
      }));
  }

  return payload.families.map((font) => ({
    ...font,
    sourceLabel: `Official Google Fonts catalog (${payload.family_count} families)`
  }));
}

async function loadOfficialCatalog() {
  if (!state.officialCatalogPromise) {
    state.officialCatalogPromise = Promise.resolve().then(() => {
      if (!EMBEDDED_CATALOG || !Array.isArray(EMBEDDED_CATALOG.families) || !EMBEDDED_CATALOG.families.length) {
        throw new Error("The embedded Google Fonts catalog is missing or empty.");
      }

      return EMBEDDED_CATALOG;
    });
  }

  return state.officialCatalogPromise;
}

function chunkCatalog(items, chunkSize) {
  const chunks = [];
  for (let index = 0; index < items.length; index += chunkSize) {
    chunks.push(items.slice(index, index + chunkSize));
  }
  return chunks;
}

async function loadGoogleFontsBatch(fonts) {
  const stylesheetUrls = buildGoogleFontsStylesheetUrls(fonts);
  for (const url of stylesheetUrls) {
    if (!FONT_STYLESHEET_CACHE.has(url)) {
      FONT_STYLESHEET_CACHE.set(
        url,
        new Promise((resolve) => {
          const link = document.createElement("link");
          link.rel = "stylesheet";
          link.href = url;
          link.onload = () => resolve();
          link.onerror = () => resolve();
          document.head.appendChild(link);
        })
      );
    }

    await FONT_STYLESHEET_CACHE.get(url);
  }

  const loadedVariants = new Set();
  const checks = fonts.flatMap((font) =>
    font.matchVariants.map(async (variant) => {
      const loaded = await loadGoogleFontVariant(font.family, variant);
      if (loaded) {
        loadedVariants.add(getFontVariantCacheKey(font.family, variant));
      }
    })
  );
  await Promise.all(checks);

  return loadedVariants;
}

function buildGoogleFontsStylesheetUrls(fonts) {
  const urls = [];
  let currentUrl = "https://fonts.googleapis.com/css2?display=swap";

  for (const font of fonts) {
    const familyParam = `&family=${buildGoogleFontsFamilyParam(font)}`;
    if (currentUrl.length + familyParam.length > GOOGLE_FONTS_URL_LIMIT) {
      urls.push(currentUrl);
      currentUrl = `https://fonts.googleapis.com/css2?display=swap${familyParam}`;
      continue;
    }

    currentUrl += familyParam;
  }

  if (currentUrl !== "https://fonts.googleapis.com/css2?display=swap") {
    urls.push(currentUrl);
  }

  return urls;
}

function encodeFontFamily(family) {
  return encodeURIComponent(family).replace(/%20/g, "+");
}

function buildGoogleFontsFamilyParam(font) {
  const variants = dedupeVariants(font.matchVariants);
  const hasItalic = variants.some((variant) => variant.style === "italic");
  if (hasItalic) {
    const pairs = variants
      .map((variant) => ({
        italicFlag: variant.style === "italic" ? 1 : 0,
        weight: variant.weight
      }))
      .sort((left, right) => {
        if (left.italicFlag !== right.italicFlag) {
          return left.italicFlag - right.italicFlag;
        }
        return left.weight - right.weight;
      })
      .map((variant) => `${variant.italicFlag},${variant.weight}`);
    return `${encodeFontFamily(font.family)}:ital,wght@${pairs.join(";")}`;
  }

  const weights = [...new Set(variants.map((variant) => variant.weight))].sort((left, right) => left - right);
  if (weights.length === 1 && weights[0] === 400) {
    return encodeFontFamily(font.family);
  }

  return `${encodeFontFamily(font.family)}:wght@${weights.join(";")}`;
}

function getCandidateVariants(font) {
  const variants = Array.isArray(font.variants) && font.variants.length ? dedupeVariants(font.variants) : [{ weight: 400, style: "normal" }];
  const preferredVariants = [
    { label: "Regular", weight: 400, style: "normal" },
    { label: "Bold", weight: 700, style: "normal" },
    { label: "Italic", weight: 400, style: "italic" },
    { label: "Bold Italic", weight: 700, style: "italic" }
  ];

  const selected = [];
  for (const preferred of preferredVariants) {
    const matches = variants.filter((variant) => variant.style === preferred.style);
    if (!matches.length) {
      continue;
    }

    const bestMatch = [...matches].sort((left, right) => {
      const weightDelta = Math.abs(left.weight - preferred.weight) - Math.abs(right.weight - preferred.weight);
      if (weightDelta !== 0) {
        return weightDelta;
      }
      return left.weight - right.weight;
    })[0];

    selected.push({
      ...bestMatch,
      label: preferred.label
    });
  }

  return dedupeVariants(selected).map((variant) => ({
    ...variant,
    label: variant.label || formatVariantLabel(variant)
  }));
}

function dedupeVariants(variants) {
  const seen = new Map();
  for (const variant of variants) {
    const key = `${variant.style}-${variant.weight}`;
    if (!seen.has(key)) {
      seen.set(key, variant);
    }
  }

  return [...seen.values()].sort((left, right) => {
    if (left.style !== right.style) {
      return left.style.localeCompare(right.style);
    }
    return left.weight - right.weight;
  });
}

function getFontVariantCacheKey(family, variant) {
  return `${family}::${variant.style}::${variant.weight}`;
}

function buildCroppedCanvas() {
  const scaleX = state.image.width / state.displayRect.width;
  const scaleY = state.image.height / state.displayRect.height;
  const cropX = Math.max(0, Math.round((state.cropRect.x - state.displayRect.x) * scaleX));
  const cropY = Math.max(0, Math.round((state.cropRect.y - state.displayRect.y) * scaleY));
  const cropWidth = Math.max(1, Math.round(state.cropRect.width * scaleX));
  const cropHeight = Math.max(1, Math.round(state.cropRect.height * scaleY));
  const crop = {
    x: cropX,
    y: cropY,
    width: Math.min(cropWidth, state.image.width - cropX),
    height: Math.min(cropHeight, state.image.height - cropY)
  };

  const canvas = document.createElement("canvas");
  canvas.width = crop.width;
  canvas.height = crop.height;

  const context = canvas.getContext("2d");
  context.drawImage(
    state.image,
    crop.x,
    crop.y,
    crop.width,
    crop.height,
    0,
    0,
    crop.width,
    crop.height
  );

  return canvas;
}

function createSignatureFromCanvas(sourceCanvas) {
  const sourceContext = sourceCanvas.getContext("2d", { willReadFrequently: true });
  const { width, height } = sourceCanvas;
  const imageData = sourceContext.getImageData(0, 0, width, height);
  const gray = new Array(width * height);
  const histogram = new Array(256).fill(0);

  for (let i = 0; i < gray.length; i += 1) {
    const offset = i * 4;
    const alpha = imageData.data[offset + 3] / 255;
    const blended =
      (0.2126 * imageData.data[offset] +
        0.7152 * imageData.data[offset + 1] +
        0.0722 * imageData.data[offset + 2]) *
        alpha +
      255 * (1 - alpha);
    const value = Math.max(0, Math.min(255, Math.round(blended)));
    gray[i] = value;
    histogram[value] += 1;
  }

  const threshold = computeOtsuThreshold(histogram, gray.length);
  let darkCount = 0;
  const primaryMask = new Uint8ClampedArray(gray.length);
  for (let i = 0; i < gray.length; i += 1) {
    if (gray[i] <= threshold) {
      primaryMask[i] = 255;
      darkCount += 1;
    }
  }

  const useInvertedMask = darkCount / gray.length > 0.45;
  const finalMask = new Uint8ClampedArray(gray.length);

  for (let i = 0; i < gray.length; i += 1) {
    finalMask[i] = useInvertedMask ? (gray[i] >= threshold ? 255 : 0) : primaryMask[i];
  }

  const bbox = getMaskBounds(finalMask, width, height);
  if (!bbox) {
    return null;
  }

  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = width;
  maskCanvas.height = height;
  const maskContext = maskCanvas.getContext("2d");
  const maskImage = maskContext.createImageData(width, height);

  for (let i = 0; i < finalMask.length; i += 1) {
    const ink = finalMask[i];
    const offset = i * 4;
    const pixel = 255 - ink;
    maskImage.data[offset] = pixel;
    maskImage.data[offset + 1] = pixel;
    maskImage.data[offset + 2] = pixel;
    maskImage.data[offset + 3] = 255;
  }

  maskContext.putImageData(maskImage, 0, 0);

  const normalizedCanvas = document.createElement("canvas");
  normalizedCanvas.width = NORMALIZED_WIDTH;
  normalizedCanvas.height = NORMALIZED_HEIGHT;
  const normalizedContext = normalizedCanvas.getContext("2d");
  normalizedContext.fillStyle = "#ffffff";
  normalizedContext.fillRect(0, 0, NORMALIZED_WIDTH, NORMALIZED_HEIGHT);
  normalizedContext.imageSmoothingEnabled = true;

  const padding = 0.12;
  const drawWidth = NORMALIZED_WIDTH * (1 - padding * 2);
  const drawHeight = NORMALIZED_HEIGHT * (1 - padding * 2);
  const scale = Math.min(drawWidth / bbox.width, drawHeight / bbox.height);
  const scaledWidth = bbox.width * scale;
  const scaledHeight = bbox.height * scale;
  const destX = (NORMALIZED_WIDTH - scaledWidth) / 2;
  const destY = (NORMALIZED_HEIGHT - scaledHeight) / 2;

  normalizedContext.drawImage(
    maskCanvas,
    bbox.x,
    bbox.y,
    bbox.width,
    bbox.height,
    destX,
    destY,
    scaledWidth,
    scaledHeight
  );

  const normalizedData = normalizedContext.getImageData(0, 0, NORMALIZED_WIDTH, NORMALIZED_HEIGHT).data;
  const signature = new Float32Array(NORMALIZED_WIDTH * NORMALIZED_HEIGHT);
  let density = 0;

  for (let i = 0; i < signature.length; i += 1) {
    const value = 1 - normalizedData[i * 4] / 255;
    signature[i] = value;
    density += value;
  }

  return {
    aspectRatio: bbox.width / bbox.height,
    density: density / signature.length,
    signature
  };
}

function renderFontSample(text, family, variant = { weight: 400, style: "normal" }) {
  const canvas = document.createElement("canvas");
  canvas.width = 1600;
  canvas.height = 460;

  const context = canvas.getContext("2d");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#000000";
  context.textBaseline = "alphabetic";

  let fontSize = 260;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    context.font = `${variant.style} ${variant.weight} ${fontSize}px "${family}", sans-serif`;
    const metrics = context.measureText(text);
    const measuredHeight = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
    const widthRatio = metrics.width / (canvas.width * 0.84);
    const heightRatio = measuredHeight / (canvas.height * 0.68);
    const ratio = Math.max(widthRatio, heightRatio);

    if (ratio > 1.02) {
      fontSize = Math.max(36, Math.floor(fontSize / ratio));
      continue;
    }

    if (ratio < 0.72) {
      fontSize = Math.min(320, Math.ceil(fontSize * 1.12));
      continue;
    }

    break;
  }

  context.font = `${variant.style} ${variant.weight} ${fontSize}px "${family}", sans-serif`;
  const metrics = context.measureText(text);
  const x = (canvas.width - metrics.width) / 2;
  const y = canvas.height / 2 + (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2;
  context.fillText(text, x, y);

  return canvas;
}

function scoreSignatureMatch(target, candidate) {
  let difference = 0;
  for (let i = 0; i < target.signature.length; i += 1) {
    difference += Math.abs(target.signature[i] - candidate.signature[i]);
  }

  const pixelDelta = difference / target.signature.length;
  const densityDelta = Math.abs(target.density - candidate.density);
  const aspectDelta = Math.min(1, Math.abs(Math.log(target.aspectRatio / candidate.aspectRatio)));
  return pixelDelta * 0.76 + densityDelta * 0.14 + aspectDelta * 0.1;
}

function renderResults(results, sampleText) {
  resultsList.innerHTML = "";

  for (let index = 0; index < results.length; index += 1) {
    const result = results[index];
    const similarity = Math.max(0, Math.round((1 - result.score) * 100));
    const card = document.createElement("article");
    card.className = "result-card";
    card.innerHTML = `
      <div class="result-header-row">
        <div class="result-familyline">
          <span class="rank-chip">${index + 1}</span>
          <h3>${escapeHtml(result.family)}</h3>
          <p class="result-meta">${escapeHtml(buildResultMeta(result))}</p>
        </div>
        <div class="result-cta">
          <p class="result-score">${similarity}% match</p>
          <button class="copy-button" data-family="${escapeAttribute(result.family)}" type="button">Copy name</button>
        </div>
      </div>
      <div class="result-body">
        <div
          class="result-preview"
          style="font-family: '${escapeAttribute(result.family)}', sans-serif; font-style: ${result.bestVariant.style}; font-weight: ${result.bestVariant.weight};"
        >
          ${escapeHtml(sampleText)}
        </div>
        <p class="slides-note">Use this exact family name in Google Slides.</p>
      </div>
    `;
    resultsList.appendChild(card);
  }

  resultsList.querySelectorAll(".copy-button").forEach((button) => {
    button.addEventListener("click", async () => {
      const family = button.dataset.family;
      try {
        if (!navigator.clipboard?.writeText) {
          throw new Error("Clipboard access is unavailable in this browser context.");
        }

        await navigator.clipboard.writeText(family);
        setStatus(`Copied "${family}" to the clipboard.`);
      } catch (error) {
        setStatus(error.message);
      }
    });
  });
}

async function loadGoogleFontVariant(family, variant) {
  const cacheKey = getFontVariantCacheKey(family, variant);
  if (FONT_LOAD_CACHE.has(cacheKey)) {
    return FONT_LOAD_CACHE.get(cacheKey);
  }

  const fontPromise = new Promise((resolve) => {
    const settle = async () => {
      try {
        await document.fonts.load(`${variant.style} ${variant.weight} 48px "${family}"`);
      } catch {
        // Ignore; the comparison will naturally fail if the font never becomes available.
      }
      resolve(document.fonts.check(`${variant.style} ${variant.weight} 48px "${family}"`));
    };

    settle();
  });

  FONT_LOAD_CACHE.set(cacheKey, fontPromise);
  return fontPromise;
}

function renderPreview() {
  previewContext.clearRect(0, 0, previewCanvas.width, previewCanvas.height);

  if (!state.image || !state.displayRect) {
    drawEmptyStage();
    return;
  }

  previewContext.fillStyle = "#fbf6f0";
  previewContext.fillRect(0, 0, previewCanvas.width, previewCanvas.height);
  previewContext.drawImage(
    state.image,
    state.displayRect.x,
    state.displayRect.y,
    state.displayRect.width,
    state.displayRect.height
  );

  if (!state.cropRect) {
    return;
  }

  previewContext.save();
  previewContext.fillStyle = "rgba(18, 12, 8, 0.26)";
  previewContext.beginPath();
  previewContext.rect(0, 0, previewCanvas.width, previewCanvas.height);
  previewContext.rect(state.cropRect.x, state.cropRect.y, state.cropRect.width, state.cropRect.height);
  previewContext.fill("evenodd");
  previewContext.restore();

  previewContext.strokeStyle = "#bf5a36";
  previewContext.lineWidth = 2.5;
  previewContext.setLineDash([10, 6]);
  previewContext.strokeRect(state.cropRect.x, state.cropRect.y, state.cropRect.width, state.cropRect.height);
  previewContext.setLineDash([]);
}

function drawEmptyStage() {
  previewContext.fillStyle = "#fbf6f0";
  previewContext.fillRect(0, 0, previewCanvas.width, previewCanvas.height);
  previewContext.fillStyle = "#0d0d0d";
  previewContext.textAlign = "center";
  previewContext.textBaseline = "middle";
  previewContext.font = '700 22px "Poppins", sans-serif';
  previewContext.fillText("Upload a screenshot to start", previewCanvas.width / 2, previewCanvas.height / 2);
}

function getDisplayRect(imageWidth, imageHeight) {
  const scale = Math.min(PREVIEW_MAX_WIDTH / imageWidth, PREVIEW_MAX_HEIGHT / imageHeight, 1);
  const width = Math.round(imageWidth * scale);
  const height = Math.round(imageHeight * scale);
  return {
    x: Math.round((previewCanvas.width - width) / 2),
    y: Math.round((previewCanvas.height - height) / 2),
    width,
    height
  };
}

function getDefaultCrop() {
  if (!state.displayRect) {
    return null;
  }

  return {
    x: state.displayRect.x + state.displayRect.width * 0.15,
    y: state.displayRect.y + state.displayRect.height * 0.34,
    width: state.displayRect.width * 0.7,
    height: state.displayRect.height * 0.18
  };
}

function getCanvasPoint(event) {
  const rect = previewCanvas.getBoundingClientRect();
  const scaleX = previewCanvas.width / rect.width;
  const scaleY = previewCanvas.height / rect.height;
  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY
  };
}

function pointInsideRect(point, rect) {
  return (
    point.x >= rect.x &&
    point.y >= rect.y &&
    point.x <= rect.x + rect.width &&
    point.y <= rect.y + rect.height
  );
}

function clampPointToRect(point, rect) {
  return {
    x: Math.min(Math.max(point.x, rect.x), rect.x + rect.width),
    y: Math.min(Math.max(point.y, rect.y), rect.y + rect.height)
  };
}

function normalizeRect(rect) {
  const normalized = { ...rect };
  if (normalized.width < 0) {
    normalized.x += normalized.width;
    normalized.width = Math.abs(normalized.width);
  }

  if (normalized.height < 0) {
    normalized.y += normalized.height;
    normalized.height = Math.abs(normalized.height);
  }

  return normalized;
}

function getMaskBounds(mask, width, height) {
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!mask[y * width + x]) {
        continue;
      }

      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }

  if (right < left || bottom < top) {
    return null;
  }

  const padding = 2;
  const x = Math.max(0, left - padding);
  const y = Math.max(0, top - padding);
  const maxX = Math.min(width - 1, right + padding);
  const maxY = Math.min(height - 1, bottom + padding);

  return {
    x,
    y,
    width: maxX - x + 1,
    height: maxY - y + 1
  };
}

function computeOtsuThreshold(histogram, totalPixels) {
  let sum = 0;
  for (let value = 0; value < histogram.length; value += 1) {
    sum += value * histogram[value];
  }

  let backgroundWeight = 0;
  let backgroundSum = 0;
  let maxVariance = 0;
  let threshold = 127;

  for (let value = 0; value < histogram.length; value += 1) {
    backgroundWeight += histogram[value];
    if (backgroundWeight === 0) {
      continue;
    }

    const foregroundWeight = totalPixels - backgroundWeight;
    if (foregroundWeight === 0) {
      break;
    }

    backgroundSum += value * histogram[value];
    const backgroundMean = backgroundSum / backgroundWeight;
    const foregroundMean = (sum - backgroundSum) / foregroundWeight;
    const variance =
      backgroundWeight * foregroundWeight * (backgroundMean - foregroundMean) * (backgroundMean - foregroundMean);

    if (variance > maxVariance) {
      maxVariance = variance;
      threshold = value;
    }
  }

  return threshold;
}

function formatCategory(category) {
  return category
    .split("-")
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");
}

function formatVariantLabel(variant) {
  const pieces = [];
  if (variant.weight !== 400 || variant.style === "italic") {
    pieces.push(String(variant.weight));
  }

  if (variant.style === "italic") {
    pieces.push("Italic");
  } else if (!pieces.length) {
    pieces.push("Regular");
  }

  return pieces.join(" ");
}

function buildResultMeta(result) {
  const details = [];
  if (result.sourceLabel) {
    details.push(result.sourceLabel);
  }

  if (result.category) {
    details.push(result.category);
  }

  if (result.bestVariant) {
    details.push(result.bestVariant.label || formatVariantLabel(result.bestVariant));
  }

  return details.join(" • ");
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escapeAttribute(value) {
  return value.replaceAll('"', "&quot;");
}

function setStatus(message) {
  statusText.textContent = message;
}

function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(resolve));
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The image could not be loaded."));
    image.src = src;
  });
}
