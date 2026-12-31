const ownerForm = document.getElementById("owner-form");
const ownerStatus = document.getElementById("owner-status");
const driverLinkPreview = document.getElementById("driver-link-preview");
const copyDriverLinkButton = document.getElementById("copy-driver-link");
const openDriverWhatsAppLink = document.getElementById("open-driver-whatsapp");
const messagePreview = document.getElementById("message-preview");
const recentSlipList = document.getElementById("recent-slip-list");
const slipInput = document.getElementById("slipNo");
const carSelect = document.getElementById("carNumber");
const providerSelect = document.getElementById("providerId");
const driverSelect = document.getElementById("driverId");
const driverNameInput = document.getElementById("driverName");
const driverPhoneInput = document.getElementById("driverPhoneNumber");
const guestMobileInput = ownerForm.querySelector('input[name="guestMobile"]');
const ownerSubmitButton = ownerForm.querySelector('button[type="submit"]');
const mainPanelLink = document.getElementById("main-panel-link");
const panelHeading = document.getElementById("panel-heading");
const adminDashboardLink = document.getElementById("admin-dashboard-link");
const employeePanelLink = document.getElementById("employee-panel-link");
const quickMonitorAdminActions = document.getElementById("quick-monitor-admin-actions");
const imageModal = document.getElementById("image-modal");
const modalImage = document.getElementById("modal-image");
const closeModal = document.getElementById("close-modal");
const archivePanel = document.getElementById("archive-panel");
const archivedSlipList = document.getElementById("archived-slip-list");
const deletedRecordsPanel = document.getElementById("deleted-records-panel");
const deletedRecordList = document.getElementById("deleted-record-list");

const state = {
  cars: [],
  providers: [],
  drivers: [],
  defaultProviderId: "",
  session: null,
  recentSlips: [],
  editingSlipNo: "",
  driverLinks: {},
};

function setOwnerStatus(message, type = "info") {
  ownerStatus.className = `status-banner ${type}`;
  ownerStatus.innerHTML = message;
}

function applyPanelBranding(session) {
  const isAdmin = Boolean(session?.isAdmin);
  const panelLabel = isAdmin ? "Owner Panel" : "User Panel";
  const headingLabel = isAdmin
    ? "Owner duty slip management with WhatsApp handoff"
    : "User duty slip management with WhatsApp handoff";

  document.title = `Travel Info Center | ${panelLabel}`;
  if (mainPanelLink) {
    mainPanelLink.textContent = panelLabel;
  }
  if (panelHeading) {
    panelHeading.textContent = headingLabel;
  }
}

function sanitizePhoneForWhatsApp(value) {
  return String(value || "").replace(/[^\d]/g, "");
}

function isMobileDevice() {
  return window.matchMedia("(max-width: 760px), (pointer: coarse)").matches;
}

function buildWhatsAppUrl(phoneNumber, message) {
  const digits = sanitizePhoneForWhatsApp(phoneNumber);
  if (!/^\d{10,15}$/.test(digits)) {
    throw new Error("WhatsApp recipient number is invalid. Check the selected driver or provider contact number.");
  }
  const params = new URLSearchParams({
    phone: digits,
    text: message,
  });
  return `https://api.whatsapp.com/send?${params.toString()}`;
}

function reserveWhatsAppWindow() {
  if (isMobileDevice()) {
    return null;
  }

  const popup = window.open("", "_blank");
  if (popup) {
    popup.document.title = "Opening WhatsApp";
    popup.document.body.style.fontFamily = "Arial, sans-serif";
    popup.document.body.style.padding = "24px";
    popup.document.body.textContent = "Preparing WhatsApp message...";
  }
  return popup;
}

function normalizeIndianPhone(value) {
  const raw = String(value || "").trim();
  const digits = raw.replace(/\D/g, "");
  if (!digits) {
    return "";
  }
  if (digits.length === 10) {
    return `+91${digits}`;
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return `+91${digits.slice(1)}`;
  }
  if (digits.length === 12 && digits.startsWith("91")) {
    return `+${digits}`;
  }
  if (raw.startsWith("+")) {
    return `+${digits}`;
  }
  return digits;
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function getStatusClass(status) {
  if (status === "Submitted") {
    return "submitted";
  }
  if (status === "Opening Saved") {
    return "opening";
  }
  return "pending";
}

function buildDriverLink(slipNo, driverToken = "", driverRecoveryGrant = "") {
  if (driverToken) {
    return new URL(
      window.TicApp.url(`/d/${encodeURIComponent(driverToken)}`),
      window.location.origin,
    ).href;
  }
  const params = new URLSearchParams({
    slip: slipNo,
  });
  if (driverRecoveryGrant) {
    params.set("grant", driverRecoveryGrant);
  }
  return new URL(
    window.TicApp.url(`/driver.html?${params.toString()}`),
    window.location.origin,
  ).href;
}

function buildWhatsAppMessage(values, driverLink) {
  return [
    "Greetings From : TRAVEL INFO CENTER,",
    "",
    "Booking Details",
    `Car Provider : ${values.providerName || ""}`,
    `Car Number : ${values.carNumber}`,
    values.carModel ? `Car Model : ${values.carModel}` : "",
    `Driver Name : ${values.driverName}`,
    `Guest Name : ${values.guestName}`,
    `Guest Mobile : ${values.guestMobile}`,
    "",
    `Duty Date : ${values.dutyDate}`,
    `Reporting Time : ${values.startTime}`,
    `Reporting Place : ${values.reportingPlace}`,
    "",
    `DutySlipNO : ${values.slipNo}`,
    "",
    "Driver Duty Link :",
    driverLink,
  ].join("\n");
}

copyDriverLinkButton?.addEventListener("click", async () => {
  const link = driverLinkPreview.href;
  if (!link || link.endsWith("#")) return;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(link);
    } else {
      const input = document.createElement("textarea");
      input.value = link;
      input.style.position = "fixed";
      input.style.opacity = "0";
      document.body.append(input);
      input.select();
      document.execCommand("copy");
      input.remove();
    }
    setOwnerStatus("Driver link copied. You can paste it into WhatsApp if the handoff does not open.", "success");
  } catch {
    window.prompt("Copy this driver link:", link);
  }
});

async function autofillSlipNumber(force = false) {
  try {
    const response = await window.Auth.apiFetch("/api/slips/next-number");
    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.error || "Unable to prepare duty slip number.");
    }

    if (force || !slipInput.value.trim()) {
      slipInput.value = payload.slipNo || "";
    }
  } catch (error) {
    if (error.message === "AUTH_REQUIRED") {
      return;
    }
  }
}

function renderCarOptions(cars = []) {
  const options = [
    '<option value="">Select car number</option>',
    ...cars.map(
      (car) =>
        `<option value="${escapeHtml(car.car_number)}">${escapeHtml(car.car_number)}</option>`,
    ),
  ];
  carSelect.innerHTML = options.join("");
}

function renderProviderOptions(providers = []) {
  providerSelect.innerHTML = ['<option value="">Select car provider</option>', ...providers
    .filter((item) => item.isActive !== false)
    .map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)}</option>`)].join("");
}

function renderDriverOptions(drivers = []) {
  driverSelect.innerHTML = ['<option value="">Select driver</option>', ...drivers
    .filter((item) => item.isActive !== false)
    .map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)} — ${escapeHtml(item.contactNumber)}</option>`)].join("");
}

function clearSelectedCar() {
  carSelect.value = "";
  driverNameInput.value = "";
  driverPhoneInput.value = "";
}

function syncSelectedDriver() {
  const selected = state.drivers.find((driver) => driver.id === driverSelect.value);
  driverNameInput.value = selected?.name || "";
  driverPhoneInput.value = selected?.contactNumber || "";
  return selected || null;
}

function syncProviderCars() {
  const cars = providerSelect.value
    ? state.cars.filter((car) => car.providerId === providerSelect.value && car.isActive !== false)
    : [];
  renderCarOptions(cars);
  clearSelectedCar();
  return cars;
}

function resetSlipEdit() {
  state.editingSlipNo = "";
  slipInput.readOnly = true;
  ownerSubmitButton.textContent = "Send To Driver";
}

function startSlipEdit(slipNo) {
  const slip = state.recentSlips.find((item) => item.slipNo === slipNo);
  if (!slip || slip.status !== "Pending") {
    return;
  }
  state.editingSlipNo = slip.slipNo;
  providerSelect.value = slip.providerId || state.defaultProviderId;
  syncProviderCars();
  carSelect.value = slip.carNumber;
  driverSelect.value = slip.driverId || "";
  syncSelectedDriver();
  ownerForm.elements.guestName.value = slip.guestName || "";
  guestMobileInput.value = slip.guestMobile || "";
  slipInput.value = slip.slipNo;
  slipInput.readOnly = true;
  ownerForm.elements.dutyDate.value = slip.dutyDate || "";
  ownerForm.elements.startTime.value = slip.startTime || "";
  ownerForm.elements.reportingPlace.value = slip.reportingPlace || "";
  ownerSubmitButton.textContent = "Save Booking Changes";
  setOwnerStatus(`Editing <strong>${escapeHtml(slip.slipNo)}</strong>. Provider, car and driver assignments can be updated before driver submission begins.`, "info");
  ownerForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

function syncSelectedCar() {
  return state.cars.find((car) => car.car_number === carSelect.value) || null;
}

function renderRecentSlips(items = []) {
  state.recentSlips = items;
  if (!items.length) {
    recentSlipList.innerHTML = '<div class="empty-state">No duty slips created yet.</div>';
    return;
  }

  recentSlipList.innerHTML = items
    .slice(0, 6)
    .map(
      (item) => {
        const driverToken = state.driverLinks[item.slipNo] || item.driverAccessToken || "";
        const driverLink = driverToken
          ? buildDriverLink(item.slipNo, driverToken)
          : "";
        const imageButtons = [];
        if (item.openingImage) {
          const openingImage = escapeHtml(window.TicApp.url(item.openingImage));
          imageButtons.push(`
            <button class="thumbnail-button" type="button" data-image="${openingImage}">
              <img class="thumbnail" src="${openingImage}" alt="Opening dashboard image" loading="lazy" />
            </button>
          `);
        }
        if (item.closingImage) {
          const closingImage = escapeHtml(window.TicApp.url(item.closingImage));
          imageButtons.push(`
            <button class="thumbnail-button" type="button" data-image="${closingImage}">
              <img class="thumbnail" src="${closingImage}" alt="Closing dashboard image" loading="lazy" />
            </button>
          `);
        }
        const imageMarkup = imageButtons.length
          ? `<div class="image-row">${imageButtons.join("")}</div>`
          : "";
        const adminActions = state.session?.isAdmin
          ? `
            <div class="button-row slip-actions">
              <button class="ghost-button" type="button" data-archive-slip="${escapeHtml(item.slipNo)}">
                Archive slip
              </button>
            </div>
          `
          : "";
        const editAction = item.status === "Pending"
          ? `
            <button class="ghost-button" type="button" data-edit-slip="${escapeHtml(item.slipNo)}">
              Edit booking
            </button>
          `
          : "";

        return `
        <article class="dashboard-item">
          <div class="dashboard-top">
            <div>
              <h3>${escapeHtml(item.slipNo)}</h3>
              <p class="help-text">${escapeHtml(item.guestName)}</p>
            </div>
            <span class="chip ${getStatusClass(item.status)}">
              ${escapeHtml(item.status)}
            </span>
          </div>
          <div class="detail-group">
            <h4 class="detail-section-title">Duty Slip Entry</h4>
            <div class="detail-list">
              <span><strong>Car Number:</strong> ${escapeHtml(item.carNumber)}</span>
              <span><strong>Driver Name:</strong> ${escapeHtml(item.driverName)}</span>
              <span><strong>Guest Mobile:</strong> ${escapeHtml(item.guestMobile)}</span>
              <span><strong>Driver Phone:</strong> ${escapeHtml(item.driverPhoneNumber || item.driverNumber)}</span>
              <span><strong>Duty Date:</strong> ${escapeHtml(item.dutyDate)}</span>
              <span><strong>Start Time:</strong> ${escapeHtml(item.startTime)}</span>
              <span><strong>Reporting Place:</strong> ${escapeHtml(item.reportingPlace)}</span>
              <span><strong>Driver Link:</strong> ${
                driverLink
                  ? `<a class="inline-link" href="${driverLink}" target="_blank" rel="noreferrer">Open secure link</a>`
                  : "Generate a new secure link below"
              }</span>
            </div>
          </div>
          <div class="detail-group">
            <h4 class="detail-section-title">Driver Entry</h4>
            ${
              item.status === "Submitted"
                ? `
                  <div class="detail-list">
                    <span><strong>Start Meter:</strong> ${escapeHtml(item.startMeter)}</span>
                    <span><strong>Close Date:</strong> ${escapeHtml(item.closeDate)}</span>
                    <span><strong>Close Time:</strong> ${escapeHtml(item.closeTime)}</span>
                    <span><strong>Close Meter:</strong> ${escapeHtml(item.closeMeter)}</span>
                    <span><strong>Timestamp:</strong> ${escapeHtml(item.timestamp)}</span>
                    <span><strong>Address:</strong> ${escapeHtml(item.address || "-")}</span>
                  </div>
                `
                : item.status === "Opening Saved"
                  ? `
                    <div class="detail-list">
                      <span><strong>Start Meter:</strong> ${escapeHtml(item.startMeter || "-")}</span>
                      <span><strong>Opening Saved:</strong> ${escapeHtml(item.openingSavedAt || item.updatedAt || item.timestamp || "-")}</span>
                      <span><strong>GPS Location:</strong> ${escapeHtml(item.openingLatitude && item.openingLongitude ? `${item.openingLatitude}, ${item.openingLongitude}` : item.openingAddress || "Location unavailable")}</span>
                      ${item.openingAddress ? `<span><strong>Address:</strong> ${escapeHtml(item.openingAddress)}</span>` : ""}
                      <span><strong>Status:</strong> Closing details are still pending.</span>
                    </div>
                  `
                : '<p class="help-text">Driver submission has not been entered yet.</p>'
            }
          </div>
          ${imageMarkup}
          <div class="button-row slip-actions">
            <button class="ghost-button" type="button" data-regenerate-driver-link="${escapeHtml(item.slipNo)}">
              Generate / replace driver link
            </button>
            <button class="ghost-button" type="button" data-revoke-driver-link="${escapeHtml(item.slipNo)}">
              Revoke driver link
            </button>
          </div>
          ${editAction ? `<div class="button-row slip-actions">${editAction}</div>` : ""}
          ${adminActions}
        </article>
      `;
      },
    )
    .join("");

  recentSlipList.querySelectorAll("[data-image]").forEach((button) => {
    button.addEventListener("click", () => {
      if (!imageModal || !modalImage) {
        window.open(button.dataset.image, "_blank", "noopener,noreferrer");
        return;
      }
      modalImage.src = button.dataset.image;
      imageModal.classList.remove("hidden");
    });
  });

  recentSlipList.querySelectorAll("[data-archive-slip]").forEach((button) => {
    button.addEventListener("click", async () => {
      const slipNo = button.dataset.archiveSlip;
      if (!slipNo || !window.confirm(`Archive ${slipNo}? It can be restored by the owner.`)) {
        return;
      }

      button.disabled = true;
      try {
        const response = await window.Auth.apiFetch(`/api/slips/${encodeURIComponent(slipNo)}`, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ permanent: false }),
        });
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload.error || "Unable to archive the duty slip.");
        }
        setOwnerStatus(`Duty slip <strong>${escapeHtml(slipNo)}</strong> was archived.`, "success");
        loadRecentSlips();
      } catch (error) {
        if (error.message !== "AUTH_REQUIRED") {
          setOwnerStatus(escapeHtml(error.message), "error");
        }
        button.disabled = false;
      }
    });
  });

  recentSlipList.querySelectorAll("[data-edit-slip]").forEach((button) => {
    button.addEventListener("click", () => startSlipEdit(button.dataset.editSlip));
  });

  recentSlipList.querySelectorAll("[data-regenerate-driver-link]").forEach((button) => {
    button.addEventListener("click", async () => {
      const slipNo = button.dataset.regenerateDriverLink;
      if (!slipNo) return;
      if (state.driverLinks[slipNo] && !window.confirm(`Replace the current link for ${slipNo}? The old link will stop working.`)) return;
      button.disabled = true;
      try {
        const response = await window.Auth.apiFetch(`/api/slips/${encodeURIComponent(slipNo)}/driver-link`, { method: "POST" });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Unable to create a driver link.");
        state.driverLinks[slipNo] = payload.driverAccessToken;
        const item = state.recentSlips.find((record) => record.slipNo === slipNo);
        const link = buildDriverLink(slipNo, payload.driverAccessToken);
        driverLinkPreview.href = link;
        driverLinkPreview.textContent = link;
        copyDriverLinkButton.disabled = false;
        openDriverWhatsAppLink.hidden = !item;
        if (item) {
          const message = buildWhatsAppMessage(item, link);
          messagePreview.textContent = message;
          openDriverWhatsAppLink.href = buildWhatsAppUrl(item.driverPhoneNumber || item.driverNumber, message);
        }
        setOwnerStatus(`New secure driver link created for <strong>${escapeHtml(slipNo)}</strong>. Copy it or open WhatsApp to send it.`, "success");
        loadRecentSlips();
      } catch (error) {
        if (error.message !== "AUTH_REQUIRED") setOwnerStatus(escapeHtml(error.message), "error");
      } finally {
        button.disabled = false;
      }
    });
  });

  recentSlipList.querySelectorAll("[data-revoke-driver-link]").forEach((button) => {
    button.addEventListener("click", async () => {
      const slipNo = button.dataset.revokeDriverLink;
      if (!slipNo || !window.confirm(`Revoke the driver link for ${slipNo}? The driver will no longer be able to open it.`)) return;
      button.disabled = true;
      try {
        const response = await window.Auth.apiFetch(`/api/slips/${encodeURIComponent(slipNo)}/driver-link/revoke`, { method: "POST" });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Unable to revoke the driver link.");
        delete state.driverLinks[slipNo];
        setOwnerStatus(`Driver link revoked for <strong>${escapeHtml(slipNo)}</strong>.`, "success");
        loadRecentSlips();
      } catch (error) {
        if (error.message !== "AUTH_REQUIRED") setOwnerStatus(escapeHtml(error.message), "error");
      } finally {
        button.disabled = false;
      }
    });
  });
}

async function loadRecentSlips() {
  try {
    const response = await window.Auth.apiFetch("/api/dashboard");
    const data = await response.json();
    renderRecentSlips(data.items || []);
  } catch (error) {
    if (error.message === "AUTH_REQUIRED") {
      return;
    }
    recentSlipList.innerHTML =
      '<div class="empty-state">Unable to load recent slips right now.</div>';
  }
}

function renderArchivedSlips(items = []) {
  if (!archivedSlipList) {
    return;
  }
  if (!items.length) {
    archivedSlipList.innerHTML = '<div class="empty-state">No archived duty slips.</div>';
    return;
  }
  archivedSlipList.innerHTML = items.map((item) => `
    <article class="dashboard-item">
      <div class="dashboard-top">
        <div>
          <h3>${escapeHtml(item.slipNo)}</h3>
          <p class="help-text">${escapeHtml(item.guestName)} | Archived ${escapeHtml(item.archivedAt || "-")}</p>
        </div>
        <span class="chip pending">Archived</span>
      </div>
      <div class="detail-list">
        <span><strong>Car Number:</strong> ${escapeHtml(item.carNumber)}</span>
        <span><strong>Duty Date:</strong> ${escapeHtml(item.dutyDate)}</span>
      </div>
      <div class="button-row slip-actions">
        <button class="ghost-button" type="button" data-restore-slip="${escapeHtml(item.slipNo)}">Restore</button>
        <button class="ghost-button" type="button" data-delete-slip="${escapeHtml(item.slipNo)}">Delete permanently</button>
      </div>
    </article>
  `).join("");

  archivedSlipList.querySelectorAll("[data-restore-slip]").forEach((button) => {
    button.addEventListener("click", async () => {
      const slipNo = button.dataset.restoreSlip;
      const response = await window.Auth.apiFetch(`/api/slips/${encodeURIComponent(slipNo)}/restore`, { method: "POST" });
      const payload = await response.json();
      if (!response.ok) {
        setOwnerStatus(escapeHtml(payload.error || "Unable to restore duty slip."), "error");
        return;
      }
      setOwnerStatus(`Duty slip <strong>${escapeHtml(slipNo)}</strong> was restored.`, "success");
      await Promise.all([loadRecentSlips(), loadArchivedSlips()]);
    });
  });

  archivedSlipList.querySelectorAll("[data-delete-slip]").forEach((button) => {
    button.addEventListener("click", async () => {
      const slipNo = button.dataset.deleteSlip;
      if (!window.confirm(`Delete ${slipNo} permanently? This removes the duty slip, driver submission, images, and archived files.`)) {
        return;
      }
      const ownerPassword = window.prompt("Enter the owner password to confirm permanent deletion:");
      if (!ownerPassword) {
        return;
      }
      const response = await window.Auth.apiFetch(`/api/slips/${encodeURIComponent(slipNo)}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ permanent: true, ownerPassword }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setOwnerStatus(escapeHtml(payload.error || "Unable to permanently delete duty slip."), "error");
        return;
      }
      setOwnerStatus(
        `Duty slip <strong>${escapeHtml(slipNo)}</strong> was permanently deleted. A copy is kept under Deleted Duty Slips.`,
        "success",
      );
      await Promise.all([loadArchivedSlips(), loadDeletedRecords()]);
    });
  });
}

function renderDeletedRecords(items = []) {
  if (!deletedRecordList) {
    return;
  }
  if (!items.length) {
    deletedRecordList.innerHTML = '<div class="empty-state">No deleted duty slips.</div>';
    return;
  }
  deletedRecordList.innerHTML = items.map((item) => {
    const photos = [
      ["Opening", item.openingImage ? window.TicApp.url(item.openingImage) : ""],
      ["Closing", item.closingImage ? window.TicApp.url(item.closingImage) : ""],
    ].filter(([, src]) => src);
    return `
      <article class="dashboard-item">
        <div class="dashboard-top">
          <div>
            <h3>${escapeHtml(item.slipNo)}</h3>
            <p class="help-text">${escapeHtml(item.guestName || "-")} | Deleted ${escapeHtml(item.deletedAt || "-")}</p>
          </div>
          <span class="chip pending">Deleted</span>
        </div>
        <div class="detail-list">
          <span><strong>Guest Mobile:</strong> ${escapeHtml(item.guestMobile || "-")}</span>
          <span><strong>Car Number:</strong> ${escapeHtml(item.carNumber || "-")}</span>
          <span><strong>Driver:</strong> ${escapeHtml(item.driverName || "-")}</span>
          <span><strong>Duty Date:</strong> ${escapeHtml(item.dutyDate || "-")}</span>
          <span><strong>Start Meter:</strong> ${escapeHtml(item.startMeter || "-")}</span>
          <span><strong>Close Meter:</strong> ${escapeHtml(item.closeMeter || "-")}</span>
          <span><strong>Opening Address:</strong> ${escapeHtml(item.openingAddress || "-")}</span>
          <span><strong>Closing Address:</strong> ${escapeHtml(item.closingAddress || "-")}</span>
        </div>
        <div class="button-row slip-actions">
          ${photos.length
            ? photos.map(([label, src]) =>
                `<button class="ghost-button" type="button" data-deleted-image="${escapeHtml(src)}">View ${label} Image</button>`,
              ).join("")
            : '<span class="help-text">No retained images.</span>'}
        </div>
      </article>
    `;
  }).join("");

  deletedRecordList.querySelectorAll("[data-deleted-image]").forEach((button) => {
    button.addEventListener("click", () => {
      const src = button.dataset.deletedImage;
      if (!imageModal || !modalImage) {
        window.open(src, "_blank", "noopener,noreferrer");
        return;
      }
      modalImage.src = src;
      imageModal.classList.remove("hidden");
    });
  });
}

async function loadDeletedRecords() {
  if (!state.session?.isAdmin || !deletedRecordsPanel) {
    return;
  }
  try {
    const response = await window.Auth.apiFetch("/api/deleted-records");
    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.error || "Unable to load deleted duty slips.");
    }
    renderDeletedRecords(payload.items || []);
  } catch (error) {
    if (error.message === "AUTH_REQUIRED") {
      return;
    }
    deletedRecordList.innerHTML = `<div class="empty-state">${escapeHtml(error.message)}</div>`;
  }
}

async function loadArchivedSlips() {
  if (!state.session?.isAdmin || !archivePanel) {
    return;
  }
  try {
    const response = await window.Auth.apiFetch("/api/slips/archived");
    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.error || "Unable to load archived duty slips.");
    }
    renderArchivedSlips(payload.items || []);
  } catch (error) {
    archivedSlipList.innerHTML = `<div class="empty-state">${escapeHtml(error.message)}</div>`;
  }
}

async function loadCars() {
  try {
    const responses = await Promise.all([
      window.Auth.apiFetch("/api/cars"), window.Auth.apiFetch("/api/providers"), window.Auth.apiFetch("/api/drivers"),
    ]);
    const payloads = await Promise.all(responses.map((response) => response.json()));
    const [carsPayload, providersPayload, driversPayload] = payloads;
    if (responses.some((response) => !response.ok)) {
      throw new Error(providersPayload.error || driversPayload.error || carsPayload.error || "Unable to load fleet records.");
    }
    state.cars = carsPayload.cars || [];
    state.providers = providersPayload.providers || [];
    state.drivers = driversPayload.drivers || [];
    state.defaultProviderId = providersPayload.defaultProviderId || "";
    renderProviderOptions(state.providers);
    renderDriverOptions(state.drivers);
    providerSelect.value = state.defaultProviderId;
    const cars = syncProviderCars();
    carSelect.disabled = !cars.length;
    driverSelect.disabled = !state.drivers.some((driver) => driver.isActive !== false);
    ownerSubmitButton.disabled = !cars.length || driverSelect.disabled;
    if (!state.defaultProviderId) {
      setOwnerStatus("Amit Sahai is not registered as an active provider yet. Ask an admin to add or activate his genuine provider record.", "info");
    } else if (!cars.length) {
      setOwnerStatus("No active cars are registered for Amit Sahai. Ask an admin to register a car for the correct provider.", "info");
    } else if (driverSelect.disabled) {
      setOwnerStatus("No active drivers are available. Ask an admin to register a driver.", "info");
    }
  } catch (error) {
    if (error.message === "AUTH_REQUIRED") {
      return;
    }
    ownerSubmitButton.disabled = true;
    carSelect.disabled = true;
    setOwnerStatus(escapeHtml(error.message), "error");
  }
}

async function applyRoleAccess() {
  try {
    const payload = await window.Auth.getSession();
    state.session = payload;
    const isAdmin = Boolean(payload.isAdmin);
    applyPanelBranding(payload);
    if (adminDashboardLink) {
      adminDashboardLink.hidden = !isAdmin;
    }
    if (employeePanelLink) {
      employeePanelLink.hidden = !isAdmin;
    }
    const providerManagementLink = document.getElementById("provider-management-link");
    if (providerManagementLink) providerManagementLink.hidden = !isAdmin;
    if (quickMonitorAdminActions) {
      quickMonitorAdminActions.hidden = false;
    }
    if (archivePanel) {
      archivePanel.hidden = !isAdmin;
    }
    if (deletedRecordsPanel) {
      deletedRecordsPanel.hidden = !isAdmin;
    }
  } catch (error) {
    if (error.message === "AUTH_REQUIRED") {
      return;
    }
  }
}

ownerForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const selectedCar = syncSelectedCar();
  if (!selectedCar) {
    setOwnerStatus("Please select a registered car number first.", "error");
    return;
  }
  if (!syncSelectedDriver()) {
    setOwnerStatus("Please select an active driver for this duty slip.", "error");
    return;
  }

  const formData = new FormData(ownerForm);
  const values = Object.fromEntries(formData.entries());
  values.carNumber = String(values.carNumber || "").trim().replaceAll(" ", "").toUpperCase();
  values.slipNo = String(values.slipNo || "").trim().replaceAll(" ", "").toUpperCase();
  values.guestMobile = normalizeIndianPhone(values.guestMobile);
  guestMobileInput.value = values.guestMobile;

  const isEditing = Boolean(state.editingSlipNo);
  const popup = isEditing ? null : reserveWhatsAppWindow();
  setOwnerStatus(isEditing ? "Saving booking changes..." : "Saving duty slip and preparing WhatsApp message...", "info");

  try {
    const response = await window.Auth.apiFetch(
      isEditing ? `/api/slips/${encodeURIComponent(state.editingSlipNo)}` : "/api/slips",
      {
      method: isEditing ? "PUT" : "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(values),
      },
    );

    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.error || "Unable to create duty slip.");
    }

    const slip = payload.slip || values;
    const createdSlipNo = slip.slipNo || values.slipNo;
    if (isEditing) {
      setOwnerStatus(`Duty slip <strong>${escapeHtml(createdSlipNo)}</strong> was updated.`, "success");
      ownerForm.reset();
      clearSelectedCar();
      resetSlipEdit();
      await Promise.all([loadRecentSlips(), autofillSlipNumber(true)]);
      return;
    }
    const driverLink = buildDriverLink(createdSlipNo, payload.driverAccessToken || slip.driverAccessToken || "", payload.driverRecoveryGrant || "");
    state.driverLinks[createdSlipNo] = payload.driverAccessToken || slip.driverAccessToken || "";
    const message = buildWhatsAppMessage({ ...slip, slipNo: createdSlipNo }, driverLink);
    const isAmitProvider = String(slip.providerName || "").trim().toLowerCase() === "amit sahai";
    const recipientPhone = isAmitProvider ? (slip.driverPhoneNumber || slip.driverNumber) : slip.providerContactNumber;
    const recipientName = isAmitProvider ? slip.driverName : slip.providerName;
    const waUrl = buildWhatsAppUrl(recipientPhone, message);

    driverLinkPreview.href = driverLink;
    driverLinkPreview.textContent = driverLink;
    copyDriverLinkButton.disabled = !driverLink;
    openDriverWhatsAppLink.href = waUrl;
    openDriverWhatsAppLink.hidden = false;
    messagePreview.textContent = message;
    setOwnerStatus(
      `Duty slip <strong>${escapeHtml(createdSlipNo)}</strong> created for car <strong>${escapeHtml(
        slip.carNumber,
      )}</strong>. A prefilled WhatsApp message is ready for ${escapeHtml(recipientName)}; staff must send it manually.`,
      "success",
    );

    if (popup) {
      popup.location.href = waUrl;
    } else if (isMobileDevice()) {
      window.location.assign(waUrl);
    }

    if (!popup) {
      setOwnerStatus(
        `Duty slip saved. <a class="inline-link" href="${waUrl}" target="_blank" rel="noreferrer">Open WhatsApp manually</a>.`,
        "success",
      );
    }

    ownerForm.reset();
    clearSelectedCar();
    resetSlipEdit();
    window.setTimeout(() => {
      autofillSlipNumber(true);
    }, 0);
    loadRecentSlips();
  } catch (error) {
    if (popup) {
      popup.close();
    }
    if (error.message === "AUTH_REQUIRED") {
      return;
    }
    setOwnerStatus(escapeHtml(error.message), "error");
  }
});

ownerForm.addEventListener("reset", () => {
  window.setTimeout(() => {
    clearSelectedCar();
    resetSlipEdit();
    autofillSlipNumber(true);
  }, 0);
});

guestMobileInput.addEventListener("blur", () => {
  guestMobileInput.value = normalizeIndianPhone(guestMobileInput.value);
});

carSelect.addEventListener("change", syncSelectedCar);
providerSelect.addEventListener("change", () => {
  const cars = syncProviderCars();
  carSelect.disabled = !cars.length;
  ownerSubmitButton.disabled = !cars.length || !driverSelect.value;
  if (!cars.length) setOwnerStatus("No active cars are registered for this provider.", "info");
});
driverSelect.addEventListener("change", () => {
  syncSelectedDriver();
  ownerSubmitButton.disabled = !carSelect.value || !driverSelect.value;
});

window.Auth.attachLogout();

if (closeModal && imageModal) {
  closeModal.addEventListener("click", () => {
    imageModal.classList.add("hidden");
  });

  imageModal.addEventListener("click", (event) => {
    if (event.target === imageModal) {
      imageModal.classList.add("hidden");
    }
  });
}

(async function initOwnerPage() {
  await applyRoleAccess();
  await Promise.all([
    loadCars(),
    autofillSlipNumber(true),
    loadRecentSlips(),
    loadArchivedSlips(),
    loadDeletedRecords(),
  ]);
  window.setInterval(loadRecentSlips, 15000);
})();
