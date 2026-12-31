const driverAlert = document.getElementById("driver-alert");
const driverProgress = document.getElementById("driver-progress");
const locationStatus = document.getElementById("location-status");
const refreshLocationButton = document.getElementById("refresh-location");
const cameraStatus = document.getElementById("camera-status");
const saveOpeningButton = document.getElementById("save-opening");
const submitButton = document.getElementById("submit-duty");
const captureOpeningButton = document.getElementById("capture-opening");
const captureClosingButton = document.getElementById("capture-closing");
const openingCameraFeed = document.getElementById("opening-camera-feed");
const closingCameraFeed = document.getElementById("closing-camera-feed");
const driverForm = document.getElementById("driver-form");
const startMeterInput = document.getElementById("startMeter");
const closeDateInput = document.getElementById("closeDate");
const closeTimeInput = document.getElementById("closeTime");
const closeMeterInput = document.getElementById("closeMeter");
const openingActions = document.getElementById("opening-actions");
const closingActions = document.getElementById("closing-actions");
const retakeOpeningButton = document.getElementById("retake-opening");
const retakeClosingButton = document.getElementById("retake-closing");

const state = {
  slip: null,
  stream: null,
  location: null,
  driverToken: "",
  driverRecoveryGrant: "",
  submission: null,
  captures: {
    opening: null,
    closing: null,
  },
};

function setAlert(message, type = "info") {
  driverAlert.className = `status-banner ${type}`;
  driverAlert.innerHTML = message;
}

function setCameraMessage(message) {
  cameraStatus.textContent = message;
}

function setLocationMessage(message) {
  locationStatus.textContent = message;
}

function setProgressMessage(message) {
  driverProgress.textContent = message;
}

function videoHasFrame(video) {
  return Boolean(video && video.readyState >= 2 && video.videoWidth && video.videoHeight);
}

function getCameraFeed(kind) {
  const preferred = kind === "closing" ? closingCameraFeed : openingCameraFeed;
  const fallback = kind === "closing" ? openingCameraFeed : closingCameraFeed;
  if (videoHasFrame(preferred) || !fallback) {
    return preferred;
  }
  if (videoHasFrame(fallback)) {
    return fallback;
  }
  return preferred || fallback;
}

function waitForVideoFrame(video, timeoutMs = 3000) {
  if (videoHasFrame(video)) {
    return Promise.resolve(video);
  }
  if (!video) {
    return Promise.reject(new Error("Camera preview is not available."));
  }

  return new Promise((resolve, reject) => {
    let timeoutId;
    const cleanup = () => {
      window.clearTimeout(timeoutId);
      video.removeEventListener("loadeddata", handleReady);
      video.removeEventListener("canplay", handleReady);
      video.removeEventListener("playing", handleReady);
    };
    const handleReady = () => {
      if (!videoHasFrame(video)) {
        return;
      }
      cleanup();
      resolve(video);
    };

    video.addEventListener("loadeddata", handleReady);
    video.addEventListener("canplay", handleReady);
    video.addEventListener("playing", handleReady);
    timeoutId = window.setTimeout(() => {
      cleanup();
      reject(new Error("Camera is still starting. Wait a moment and capture again."));
    }, timeoutMs);

    if (typeof video.play === "function") {
      video.play().catch(() => {});
    }
  });
}

function getFallbackCameraFeed(kind) {
  if (kind === "closing") {
    return closingCameraFeed || openingCameraFeed;
  }
  return openingCameraFeed || closingCameraFeed;
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function getQuerySlipNumber() {
  const params = new URLSearchParams(window.location.search);
  return String(params.get("slip") || "").trim().replaceAll(" ", "").toUpperCase();
}

function getQueryDriverToken() {
  const params = new URLSearchParams(window.location.search);
  return String(params.get("token") || "").trim();
}

function getQueryDriverRecoveryGrant() {
  const params = new URLSearchParams(window.location.search);
  return String(params.get("grant") || "").trim();
}

function fillSlipFields(slip) {
  document.getElementById("guestName").value = slip.guestName || "";
  document.getElementById("guestMobile").value = slip.guestMobile || "";
  document.getElementById("slipNo").value = slip.slipNo || "";
  document.getElementById("carNumber").value = slip.carNumber || "";
  document.getElementById("driverName").value = slip.driverName || "";
  document.getElementById("dutyDate").value = slip.dutyDate || "";
  document.getElementById("startTime").value = slip.startTime || "";
  document.getElementById("reportingPlace").value = slip.reportingPlace || "";
}

function setClosingAvailability(enabled) {
  closeDateInput.disabled = !enabled;
  closeTimeInput.disabled = !enabled;
  closeMeterInput.disabled = !enabled;
  captureClosingButton.disabled = !enabled;
  submitButton.disabled = !enabled;
}

function resetCaptureCard(kind) {
  const preview = document.getElementById(`${kind}-preview`);
  const meta = document.getElementById(`${kind}-meta`);
  const card = document.getElementById(`${kind}-card`);
  preview.removeAttribute("src");
  preview.style.display = "none";
  meta.textContent = "Not captured yet.";
  card.classList.remove("ready");
  document.getElementById(`${kind}-actions`).hidden = true;
}

function markSavedCapture(kind, metaText) {
  const preview = document.getElementById(`${kind}-preview`);
  const meta = document.getElementById(`${kind}-meta`);
  const card = document.getElementById(`${kind}-card`);
  preview.removeAttribute("src");
  preview.style.display = "none";
  meta.textContent = metaText;
  card.classList.add("ready");
  document.getElementById(`${kind}-actions`).hidden = true;
}

function clearCapture(kind) {
  const capture = state.captures[kind];
  if (capture?.previewUrl) {
    URL.revokeObjectURL(capture.previewUrl);
  }
  state.captures[kind] = null;
}

function applySubmissionState(submission) {
  state.submission = submission || null;
  const submissionStatus = submission?.submissionStatus || "pending";

  saveOpeningButton.disabled = false;
  captureOpeningButton.disabled = false;
  startMeterInput.disabled = false;

  if (submissionStatus === "completed") {
    startMeterInput.value = submission.startMeter || "";
    closeDateInput.value = submission.closeDate || "";
    closeTimeInput.value = submission.closeTime || "";
    closeMeterInput.value = submission.closeMeter || "";
    if (!state.captures.opening) {
      markSavedCapture(
        "opening",
        `Opening already saved on ${submission.openingSavedAt || submission.updatedAt || submission.timestamp || "-"}.`,
      );
    }
    if (!state.captures.closing) {
      markSavedCapture(
        "closing",
        `Closing already submitted on ${submission.submittedAt || submission.updatedAt || submission.timestamp || "-"}.`,
      );
    }
    saveOpeningButton.disabled = true;
    captureOpeningButton.disabled = true;
    startMeterInput.disabled = true;
    saveOpeningButton.textContent = "Opening Locked";
    setClosingAvailability(false);
    setProgressMessage("Opening and closing details have already been submitted for this duty slip.");
    setCameraMessage("This duty slip is already fully submitted.");
    return;
  }

  if (submissionStatus === "opening_saved") {
    startMeterInput.value = submission.startMeter || "";
    if (!state.captures.opening) {
      markSavedCapture(
        "opening",
        `Opening saved on ${submission.openingSavedAt || submission.updatedAt || submission.timestamp || "-"}.`,
      );
    }
    saveOpeningButton.disabled = true;
    captureOpeningButton.disabled = true;
    startMeterInput.disabled = true;
    saveOpeningButton.textContent = "Opening Locked";
    setClosingAvailability(true);
    setProgressMessage(
      "Opening details are locked. Use this same secure link later to submit the closing details.",
    );
    setCameraMessage("Opening details are already saved. Continue with the closing step when the duty ends.");
    return;
  }

  saveOpeningButton.textContent = "Save Opening Details";
  setClosingAvailability(false);
  if (!state.captures.opening) {
    resetCaptureCard("opening");
  }
  if (!state.captures.closing) {
    resetCaptureCard("closing");
  }
  setProgressMessage(
    "Save the opening details first. You can open the same secure link later and add the closing details when the duty ends.",
  );
}

async function fetchSlip() {
  const slipNo = getQuerySlipNumber();
  const pathMatch = window.location.pathname.match(/\/d\/([A-Za-z0-9_-]{40,60})\/?$/);
  const shortToken = pathMatch?.[1] || "";
  state.driverToken = shortToken || getQueryDriverToken();
  state.driverRecoveryGrant = getQueryDriverRecoveryGrant();
  if (!state.driverToken || (!shortToken && !slipNo)) {
    throw new Error("This driver link is missing or invalid. Ask TIC staff to send a new link.");
  }

  let response;
  if (shortToken) {
    // Remove the bearer token from browser history immediately. The lookup
    // request sends it in a JSON body, not a URL or Referer header.
    window.history.replaceState({}, "", window.TicApp.url("/driver.html"));
    response = await fetch(window.TicApp.url("/api/driver-links/lookup"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: state.driverToken }),
    });
  } else {
    const params = new URLSearchParams({ token: state.driverToken });
    if (state.driverRecoveryGrant) {
      params.set("grant", state.driverRecoveryGrant);
    }
    response = await fetch(
      window.TicApp.url(`/api/slips/${encodeURIComponent(slipNo)}?${params.toString()}`),
    );
  }
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload.error || "Duty slip could not be loaded.");
  }

  state.slip = payload.slip;
  fillSlipFields(payload.slip);
  applySubmissionState(payload.slip.driverSubmission);
  setAlert(
      `Duty slip <strong>${escapeHtml(payload.slip.slipNo || slipNo)}</strong> loaded for car <strong>${escapeHtml(
      payload.slip.carNumber || "-",
    )}</strong>.`,
    "success",
  );
}

async function startCamera() {
  if (state.stream) {
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("This browser does not support camera capture.");
  }
  setCameraMessage("Opening the rear camera...");
  try {
    state.stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 1600, max: 1920 },
        height: { ideal: 900, max: 1080 },
      },
      audio: false,
    });
  } catch (error) {
    if (error.name === "NotAllowedError" || error.name === "SecurityError") {
      throw new Error("Camera permission was denied. Allow camera access in your browser settings, then retry.");
    }
    if (error.name === "NotFoundError" || error.name === "OverconstrainedError") {
      throw new Error("No usable camera was found on this device.");
    }
    throw new Error("The camera could not start. Check camera access and try again.");
  }

  const feeds = [openingCameraFeed, closingCameraFeed].filter(Boolean);
  feeds.forEach((feed) => {
    if (feed) {
      feed.srcObject = state.stream;
    }
  });
  await Promise.allSettled(
    feeds.map((feed) => (typeof feed.play === "function" ? feed.play() : Promise.resolve())),
  );
  setCameraMessage("Camera ready. Capture the required dashboard image for the current step.");
}

function stopCamera() {
  if (state.stream) {
    state.stream.getTracks().forEach((track) => track.stop());
    state.stream = null;
  }
}

function formatDateTime(value) {
  const date = value instanceof Date ? value : new Date(value);
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${day}-${month}-${year} ${hours}:${minutes}`;
}

function getCurrentPosition() {
  if (!navigator.geolocation) {
    return Promise.reject(new Error("Geolocation is not available in this browser."));
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    });
  });
}

async function resolveLocation(forceRefresh = false) {
  if (state.location && !forceRefresh) {
    return state.location;
  }

  setLocationMessage("Fetching GPS coordinates...");
  const position = await getCurrentPosition();
  const latitude = position.coords.latitude.toFixed(6);
  const longitude = position.coords.longitude.toFixed(6);
  let address = "";
  let city = "";

  try {
    // The server only answers holders of a valid driver link.
    const params = new URLSearchParams({ lat: latitude, lon: longitude });
    const response = await fetch(window.TicApp.url(`/api/reverse-geocode?${params.toString()}`), {
      headers: { "X-TIC-Driver-Token": state.driverToken },
    });
    const payload = await response.json();
    address = payload.address || "";
    city = payload.city || "";
  } catch (error) {
    address = "";
  }

  state.location = {
    latitude,
    longitude,
    address: address || `Lat: ${latitude}, Lng: ${longitude}`,
    city,
  };

  setLocationMessage(
    `${state.location.address} | Lat ${state.location.latitude} | Lng ${state.location.longitude}`,
  );
  return state.location;
}

function wrapText(context, text, maxWidth) {
  const words = String(text || "").split(/\s+/);
  const lines = [];
  let currentLine = "";

  words.forEach((word) => {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    if (context.measureText(testLine).width > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  });

  if (currentLine) {
    lines.push(currentLine);
  }

  return lines;
}

function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Unable to generate image blob."));
        }
      },
      "image/jpeg",
      0.92,
    );
  });
}

function updateCaptureCard(kind, previewUrl, metaText) {
  const preview = document.getElementById(`${kind}-preview`);
  const meta = document.getElementById(`${kind}-meta`);
  const card = document.getElementById(`${kind}-card`);
  preview.src = previewUrl;
  preview.style.display = "block";
  meta.textContent = metaText;
  card.classList.add("ready");
}

async function captureDashboard(kind) {
  if (!state.stream) {
    await startCamera();
  }
  const video = getCameraFeed(kind) || getFallbackCameraFeed(kind);
  if (!video) {
    throw new Error("Camera preview is not available.");
  }
  await waitForVideoFrame(video);

  const capturedAt = new Date();
  const sourceWidth = video.videoWidth || openingCameraFeed?.videoWidth || closingCameraFeed?.videoWidth || 1280;
  const sourceHeight = video.videoHeight || openingCameraFeed?.videoHeight || closingCameraFeed?.videoHeight || 960;
  const scale = Math.min(1, 1600 / sourceWidth, 1200 / sourceHeight);
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  canvas.width = width;
  canvas.height = height;
  context.drawImage(video, 0, 0, width, height);

  // Publish a clean preview first. GPS, geocoding, and watermark work happen
  // only after the driver can see and choose what to do with the capture.
  const blob = await canvasToBlob(canvas);
  clearCapture(kind);
  const capture = {
    blob,
    previewUrl: URL.createObjectURL(blob),
    capturedAt: capturedAt.toISOString(),
    captureId: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    location: null,
    locationPromise: null,
    watermarkedBlob: null,
    uploading: false,
  };
  state.captures[kind] = capture;
  updateCaptureCard(kind, capture.previewUrl, `${formatDateTime(capturedAt)} | Preparing location in the background`);
  document.getElementById(`${kind}-actions`).hidden = false;
  const submitPhotoButton = kind === "opening" ? saveOpeningButton : submitButton;
  submitPhotoButton.disabled = false;
  submitPhotoButton.textContent = "Submit Photo";
  setCameraMessage(`${kind === "opening" ? "Opening" : "Closing"} photo captured. Preview is ready.`);

  capture.locationPromise = resolveLocation(true)
    .then((location) => {
      capture.location = location;
      if (state.captures[kind] === capture) {
        document.getElementById(`${kind}-meta`).textContent = `${formatDateTime(capturedAt)} | ${location.address}`;
      }
      return location;
    })
    .catch(() => {
      const unavailable = { latitude: "", longitude: "", address: "Location unavailable", city: "" };
      capture.location = unavailable;
      if (state.captures[kind] === capture) {
        document.getElementById(`${kind}-meta`).textContent = `${formatDateTime(capturedAt)} | Location unavailable`;
      }
      return unavailable;
    });
}

async function createWatermarkedBlob(capture, location) {
  let image;
  let temporaryUrl = "";
  if (window.createImageBitmap) {
    image = await createImageBitmap(capture.blob);
  } else {
    temporaryUrl = URL.createObjectURL(capture.blob);
    image = await new Promise((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Captured photo could not be prepared. Retake the photo and try again."));
      element.src = temporaryUrl;
    });
  }
  const scale = Math.min(1, 1600 / image.width, 1200 / image.height);
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  canvas.width = width;
  canvas.height = height;
  context.drawImage(image, 0, 0, width, height);
  image.close?.();
  if (temporaryUrl) URL.revokeObjectURL(temporaryUrl);
  const title = "TRAVEL INFO CENTER";
  const fontSize = Math.max(26, Math.round(width * 0.022));
  const contentWidth = width - 100;
  context.font = `600 ${fontSize}px Trebuchet MS`;
  const addressLines = wrapText(context, location.address || "Location unavailable", contentWidth);
  const lines = [
    title,
    formatDateTime(capture.capturedAt),
    ...addressLines,
    `Lat: ${location.latitude || "Unavailable"}`,
    `Lng: ${location.longitude || "Unavailable"}`,
  ];
  const lineHeight = fontSize + 8;
  const boxHeight = lineHeight * lines.length + 34;

  context.fillStyle = "rgba(0, 0, 0, 0.55)";
  context.fillRect(24, height - boxHeight - 24, width - 48, boxHeight);
  context.fillStyle = "#ffffff";

  lines.forEach((line, index) => {
    context.fillText(line, 42, height - boxHeight + 16 + lineHeight * (index + 0.4));
  });

  return canvasToBlob(canvas);
}

function buildSubmissionFormData(mode, capture, latestLocation) {
  const formData = new FormData();
  formData.append("submissionMode", mode);
  formData.append("captureId", capture.captureId);
  formData.append("driverToken", state.driverToken);
  if (state.driverRecoveryGrant) {
    formData.append("driverGrant", state.driverRecoveryGrant);
  }
  formData.append("slipNo", state.slip.slipNo);
  formData.append("guestName", state.slip.guestName);
  formData.append("guestMobile", state.slip.guestMobile);
  formData.append("carNumber", state.slip.carNumber || "");
  formData.append("driverName", state.slip.driverName || "");
  formData.append("driverPhoneNumber", state.slip.driverPhoneNumber || state.slip.driverNumber || "");
  formData.append("driverNumber", state.slip.driverNumber || "");
  formData.append("dutyDate", state.slip.dutyDate);
  formData.append("startTime", state.slip.startTime);
  formData.append("reportingPlace", state.slip.reportingPlace);
  formData.append("timestamp", capture.capturedAt);
  formData.append("latitude", latestLocation.latitude || "");
  formData.append("longitude", latestLocation.longitude || "");
  formData.append("address", latestLocation.address || "Location unavailable");
  formData.append("city", latestLocation.city || "");
  return formData;
}

function uploadFormData(formData, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", window.TicApp.url("/api/driver-submissions"));
    xhr.withCredentials = true;
    xhr.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    });
    xhr.addEventListener("load", () => {
      let payload = {};
      try { payload = JSON.parse(xhr.responseText || "{}"); } catch {}
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(payload);
      } else {
        reject(new Error(payload.error || "Unable to upload the photo. Check your connection and retry."));
      }
    });
    xhr.addEventListener("error", () => reject(new Error("Network connection was interrupted. Your photo is still here; retry the upload.")));
    xhr.addEventListener("abort", () => reject(new Error("Upload was interrupted. Your photo is still here; retry the upload.")));
    xhr.send(formData);
  });
}

async function saveOpeningDetails() {
  if (!state.slip) {
    setAlert("Duty slip data is missing.", "error");
    return;
  }
  if (state.submission?.submissionStatus === "completed") {
    setAlert("Opening and closing details are already submitted for this duty slip.", "error");
    return;
  }
  if (!state.captures.opening) {
    setAlert("Capture the opening dashboard image before saving the opening details.", "error");
    return;
  }
  const startMeter = startMeterInput.value.trim();
  if (!startMeter) {
    setAlert("Please enter the start meter before saving the opening details.", "error");
    return;
  }

  const capture = state.captures.opening;
  if (capture.uploading) return;
  capture.uploading = true;
  saveOpeningButton.disabled = true;
  retakeOpeningButton.disabled = true;
  setAlert("Preparing the watermarked opening photo...", "info");
  try {
    const latestLocation = await (capture.locationPromise || Promise.resolve(capture.location)).catch(() => null)
      || { latitude: "", longitude: "", address: "Location unavailable", city: "" };
    capture.location = latestLocation;
    if (!capture.watermarkedBlob) {
      capture.watermarkedBlob = await createWatermarkedBlob(capture, latestLocation);
    }
    const formData = buildSubmissionFormData("opening", capture, latestLocation);
    formData.append("startMeter", startMeter);
    formData.append("openingImage", capture.watermarkedBlob, `${state.slip.slipNo}-opening.jpg`);
    setAlert("Uploading opening photo...", "info");
    const payload = await uploadFormData(formData, (percent) => setProgressMessage(`Opening photo upload: ${percent}%`));

    clearCapture("opening");
    applySubmissionState(payload.submission);
    setAlert(
      `Opening details saved for <strong>${escapeHtml(
        state.slip.slipNo,
      )}</strong>. Use the same secure link later to submit the closing details.`,
      "success",
    );
  } catch (error) {
    saveOpeningButton.textContent = "Retry Upload";
    setAlert(`${escapeHtml(error.message)} Your captured photo is still available.`, "error");
  } finally {
    capture.uploading = false;
    retakeOpeningButton.disabled = false;
    if (state.submission?.submissionStatus === "pending" || !state.submission) {
      saveOpeningButton.disabled = false;
    }
  }
}

async function submitDuty(event) {
  event.preventDefault();

  if (!state.slip) {
    setAlert("Duty slip data is missing.", "error");
    return;
  }
  if (!state.submission || state.submission.submissionStatus !== "opening_saved") {
    setAlert("Save the opening details first. You can submit the closing details afterwards.", "error");
    return;
  }
  if (!state.captures.closing) {
    setAlert("Capture the closing dashboard image before submitting the closing details.", "error");
    return;
  }

  const closeDate = closeDateInput.value.trim();
  const closeTime = closeTimeInput.value.trim();
  const closeMeter = closeMeterInput.value.trim();
  if (!closeDate || !closeTime || !closeMeter) {
    setAlert("Please fill all closing fields before submitting the closing details.", "error");
    return;
  }

  const startMeterValue = Number(state.submission.startMeter || startMeterInput.value || 0);
  if (Number(closeMeter) < startMeterValue) {
    setAlert("Close meter cannot be less than start meter.", "error");
    return;
  }

  const capture = state.captures.closing;
  if (capture.uploading) return;
  capture.uploading = true;
  submitButton.disabled = true;
  retakeClosingButton.disabled = true;
  setAlert("Preparing the watermarked closing photo...", "info");
  try {
    const latestLocation = await (capture.locationPromise || Promise.resolve(capture.location)).catch(() => null)
      || { latitude: "", longitude: "", address: "Location unavailable", city: "" };
    capture.location = latestLocation;
    if (!capture.watermarkedBlob) {
      capture.watermarkedBlob = await createWatermarkedBlob(capture, latestLocation);
    }
    const formData = buildSubmissionFormData("closing", capture, latestLocation);
    formData.append("closeDate", closeDate);
    formData.append("closeTime", closeTime);
    formData.append("closeMeter", closeMeter);
    formData.append("closingImage", capture.watermarkedBlob, `${state.slip.slipNo}-closing.jpg`);
    setAlert("Uploading closing photo...", "info");
    const payload = await uploadFormData(formData, (percent) => setProgressMessage(`Closing photo upload: ${percent}%`));

    clearCapture("closing");
    applySubmissionState(payload.submission);
    setAlert(
      `Closing details submitted for <strong>${escapeHtml(
        state.slip.slipNo,
      )}</strong>. Admin can now review the completed duty in the dashboard.`,
      "success",
    );
  } catch (error) {
    submitButton.textContent = "Retry Upload";
    setAlert(`${escapeHtml(error.message)} Your captured photo is still available.`, "error");
  } finally {
    capture.uploading = false;
    retakeClosingButton.disabled = false;
    if (state.submission?.submissionStatus !== "completed") {
      submitButton.disabled = false;
    }
  }
}

refreshLocationButton.addEventListener("click", async () => {
  try {
    await resolveLocation(true);
  } catch (error) {
    setAlert(escapeHtml(error.message), "error");
  }
});

function retakePhoto(kind) {
  clearCapture(kind);
  resetCaptureCard(kind);
  const submitPhotoButton = kind === "opening" ? saveOpeningButton : submitButton;
  submitPhotoButton.textContent = "Submit Photo";
  submitPhotoButton.disabled = true;
  setCameraMessage(`Camera ready. Capture the ${kind} dashboard photo when ready.`);
  startCamera().catch((error) => setCameraMessage(error.message));
}

retakeOpeningButton.addEventListener("click", () => retakePhoto("opening"));
retakeClosingButton.addEventListener("click", () => retakePhoto("closing"));

saveOpeningButton.addEventListener("click", async () => {
  try {
    await saveOpeningDetails();
  } catch (error) {
    setAlert(escapeHtml(error.message), "error");
  }
});

captureOpeningButton.addEventListener("click", async () => {
  try {
    await captureDashboard("opening");
  } catch (error) {
    setAlert(escapeHtml(error.message), "error");
  }
});

captureClosingButton.addEventListener("click", async () => {
  try {
    await captureDashboard("closing");
  } catch (error) {
    setAlert(escapeHtml(error.message), "error");
  }
});

driverForm.addEventListener("submit", submitDuty);
submitButton.addEventListener("click", submitDuty);
window.addEventListener("beforeunload", stopCamera);

(async function initDriverPage() {
  try {
    await fetchSlip();
  } catch (error) {
    setAlert(escapeHtml(error.message), "error");
    saveOpeningButton.disabled = true;
    submitButton.disabled = true;
    captureOpeningButton.disabled = true;
    captureClosingButton.disabled = true;
    return;
  }

  if (state.submission?.submissionStatus === "completed") {
    return;
  }

  try {
    await startCamera();
  } catch (error) {
    setCameraMessage(error.message);
    setAlert("Duty slip loaded. Allow camera access, then tap the capture button again.", "error");
  }

  try {
    await resolveLocation(false);
  } catch (error) {
    setLocationMessage(error.message);
    setAlert("Duty slip loaded. Allow GPS access, then refresh location or capture again.", "error");
  }
})();
