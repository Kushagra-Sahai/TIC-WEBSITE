const carForm = document.getElementById("car-form");
const carStatus = document.getElementById("car-status");
const carList = document.getElementById("car-list");
const carCount = document.getElementById("car-count");
const saveCarButton = document.getElementById("save-car-button");
const cancelCarEditButton = document.getElementById("cancel-car-edit");
const carNumberInput = document.getElementById("car-number");
const carModelInput = document.getElementById("car-model");
const carProviderSelect = document.getElementById("car-provider");
const filterForm = document.getElementById("filter-form");
const filterSlip = document.getElementById("filter-slip");
const filterDate = document.getElementById("filter-date");
const resetFiltersButton = document.getElementById("reset-filters");
const dashboardGrid = document.getElementById("dashboard-grid");
const totalCount = document.getElementById("total-count");
const submittedCount = document.getElementById("submitted-count");
const pendingCount = document.getElementById("pending-count");
const imageModal = document.getElementById("image-modal");
const modalImage = document.getElementById("modal-image");
const closeModal = document.getElementById("close-modal");

const state = {
  cars: [],
  providers: [],
  editingCarNumber: "",
};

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

function setCarStatus(message, type = "info") {
  carStatus.className = `status-banner ${type}`;
  carStatus.innerHTML = message;
}

function resetCarForm(message = "Choose the car owner / provider. Add or edit drivers separately in Car Providers & Drivers.", type = "info") {
  state.editingCarNumber = "";
  carForm.reset();
  saveCarButton.textContent = "Add Car";
  cancelCarEditButton.hidden = true;
  setCarStatus(message, type);
}

function startEditingCar(carNumber) {
  const car = state.cars.find((item) => item.car_number === carNumber);
  if (!car) {
    return;
  }

  state.editingCarNumber = car.car_number;
  carNumberInput.value = car.car_number;
  carModelInput.value = car.model || "";
  carProviderSelect.value = car.providerId || "";
  saveCarButton.textContent = "Save Changes";
  cancelCarEditButton.hidden = false;
  setCarStatus(
    `Editing car <strong>${escapeHtml(car.car_number)}</strong>. Saving now will update future duty slips only.`,
    "info",
  );
}

function renderCars(cars = []) {
  carCount.textContent = `${cars.length} ${cars.length === 1 ? "Car" : "Cars"}`;

  if (!cars.length) {
    carList.innerHTML = '<div class="empty-state">No cars added yet.</div>';
    return;
  }

  carList.innerHTML = cars
    .map(
      (car) => {
        const provider = state.providers.find((item) => item.id === car.providerId);
        return `
        <article class="dashboard-item">
          <div class="dashboard-top">
            <div>
              <h3>${escapeHtml(car.car_number)}</h3>
              <p class="help-text">${escapeHtml(car.model || "Model not recorded")}</p>
            </div>
            <span class="chip pending">${escapeHtml(provider?.name || "Needs provider assignment")}</span>
          </div>
          <div class="detail-list">
            <span><strong>Car Owner / Provider:</strong> ${escapeHtml(provider?.name || "Needs provider assignment")}</span>
            <span><strong>Driver:</strong> Assigned separately on each duty slip</span>
          </div>
          <div class="button-row">
            <button
              type="button"
              class="ghost-button inline-button"
              data-edit-car="${escapeHtml(car.car_number)}"
            >
              Edit
            </button>
          </div>
        </article>
      `;
      },
    )
    .join("");

  carList.querySelectorAll("[data-edit-car]").forEach((button) => {
    button.addEventListener("click", () => {
      startEditingCar(button.dataset.editCar);
    });
  });
}

async function loadCars() {
  try {
    const [carsResponse, providersResponse] = await Promise.all([
      window.Auth.apiFetch("/api/cars"),
      window.Auth.apiFetch("/api/providers"),
    ]);
    const [carsPayload, providersPayload] = await Promise.all([
      carsResponse.json(),
      providersResponse.json(),
    ]);
    if (!carsResponse.ok || !providersResponse.ok) {
      throw new Error(carsPayload.error || providersPayload.error || "Unable to load cars and providers.");
    }

    const selectedProviderId = carProviderSelect.value;
    state.providers = providersPayload.providers || [];
    carProviderSelect.innerHTML = [
      '<option value="">Select car owner / provider</option>',
      ...state.providers
        .filter((provider) => provider.isActive)
        .map((provider) => `<option value="${escapeHtml(provider.id)}">${escapeHtml(provider.name)}</option>`),
    ].join("");
    const defaultProviderId = providersPayload.defaultProviderId || state.providers.find((provider) => provider.name?.trim().toLowerCase() === "amit sahai")?.id;
    carProviderSelect.value = state.providers.some((provider) => provider.id === selectedProviderId && provider.isActive)
      ? selectedProviderId
      : defaultProviderId || "";
    state.cars = carsPayload.cars || [];
    renderCars(state.cars);
    if (!state.providers.some((provider) => provider.isActive)) {
      setCarStatus('Add an active provider in <a href="/providers.html">Car Providers &amp; Drivers</a> before adding a car.', "info");
    }
  } catch (error) {
    if (error.message === "AUTH_REQUIRED") {
      return;
    }
    carList.innerHTML = '<div class="empty-state">Unable to load car records right now.</div>';
    setCarStatus(escapeHtml(error.message), "error");
  }
}

function buildCard(item) {
  const statusClass = getStatusClass(item.status);
  const locationMarkup = item.mapLink
    ? `<a class="inline-link" href="${escapeHtml(item.mapLink)}" target="_blank" rel="noreferrer">${escapeHtml(
        item.address,
      )}</a>`
    : '<span class="help-text">Waiting for driver submission.</span>';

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
    ? `
        <div class="image-row">
          ${imageButtons.join("")}
        </div>
      `
    : '<div class="help-text">Opening and closing images will appear after driver submission.</div>';

  return `
    <article class="dashboard-item">
      <div class="dashboard-top">
        <div>
          <h3>${escapeHtml(item.slipNo)}</h3>
          <p class="help-text">${escapeHtml(item.guestName)} | ${escapeHtml(item.guestMobile)}</p>
        </div>
        <span class="chip ${statusClass}">${escapeHtml(item.status)}</span>
      </div>

      <div class="detail-group">
        <h4 class="detail-section-title">Owner Entry</h4>
        <div class="detail-list">
          <span><strong>Car Number:</strong> ${escapeHtml(item.carNumber)}</span>
          <span><strong>Driver Name:</strong> ${escapeHtml(item.driverName)}</span>
          <span><strong>Driver Phone:</strong> ${escapeHtml(item.driverPhoneNumber || item.driverNumber)}</span>
          <span><strong>Duty Date:</strong> ${escapeHtml(item.dutyDate)}</span>
          <span><strong>Start Time:</strong> ${escapeHtml(item.startTime)}</span>
          <span><strong>Reporting Place:</strong> ${escapeHtml(item.reportingPlace)}</span>
          <span><strong>Created At:</strong> ${escapeHtml(item.createdAt || "-")}</span>
        </div>
      </div>

      <div class="detail-group">
        <h4 class="detail-section-title">Driver Entry</h4>
        ${
          item.status === "Submitted"
            ? `
              <div class="detail-list">
                <span><strong>Start Meter:</strong> ${escapeHtml(item.startMeter || "-")}</span>
                <span><strong>Close Date:</strong> ${escapeHtml(item.closeDate || "-")}</span>
                <span><strong>Close Time:</strong> ${escapeHtml(item.closeTime || "-")}</span>
                <span><strong>Close Meter:</strong> ${escapeHtml(item.closeMeter || "-")}</span>
                <span><strong>Timestamp:</strong> ${escapeHtml(item.timestamp || "-")}</span>
                <span><strong>Submitted At:</strong> ${escapeHtml(item.submittedAt || "-")}</span>
                <span><strong>Location:</strong> ${locationMarkup}</span>
              </div>
            `
            : item.status === "Opening Saved"
              ? `
                <div class="detail-list">
                  <span><strong>Start Meter:</strong> ${escapeHtml(item.startMeter || "-")}</span>
                  <span><strong>Opening Saved:</strong> ${escapeHtml(item.openingSavedAt || item.updatedAt || item.timestamp || "-")}</span>
                  <span><strong>Location:</strong> ${locationMarkup}</span>
                  <span><strong>Status:</strong> Closing details are still pending.</span>
                </div>
              `
            : '<p class="help-text">Driver submission has not been entered yet.</p>'
        }
      </div>

      ${imageMarkup}
    </article>
  `;
}

function renderDashboard(items) {
  if (!items.length) {
    dashboardGrid.innerHTML =
      '<div class="empty-state">No duty slips match the current filters.</div>';
    return;
  }

  dashboardGrid.innerHTML = items.map(buildCard).join("");
  dashboardGrid.querySelectorAll("[data-image]").forEach((button) => {
    button.addEventListener("click", () => {
      modalImage.src = button.dataset.image;
      imageModal.classList.remove("hidden");
    });
  });
}

async function loadDashboard() {
  try {
    const params = new URLSearchParams();
    if (filterSlip.value.trim()) {
      params.set("slip", filterSlip.value.trim());
    }
    if (filterDate.value) {
      params.set("date", filterDate.value);
    }

    const query = params.toString();
    const response = await window.Auth.apiFetch(query ? `/api/dashboard?${query}` : "/api/dashboard");
    const payload = await response.json();

    totalCount.textContent = payload.summary?.total ?? 0;
    submittedCount.textContent = payload.summary?.submitted ?? 0;
    pendingCount.textContent = payload.summary?.pending ?? 0;
    renderDashboard(payload.items || []);
  } catch (error) {
    if (error.message === "AUTH_REQUIRED") {
      return;
    }
    dashboardGrid.innerHTML =
      '<div class="empty-state">Unable to load dashboard data right now.</div>';
  }
}

carForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const payload = {
    car_number: carNumberInput.value,
    model: carModelInput.value,
    providerId: carProviderSelect.value,
    isActive: true,
  };
  const isEditing = Boolean(state.editingCarNumber);
  const url = isEditing
    ? `/api/cars/${encodeURIComponent(state.editingCarNumber)}`
    : "/api/cars";
  const method = isEditing ? "PUT" : "POST";

  setCarStatus(
    isEditing ? "Updating car record..." : "Saving new car record...",
    "info",
  );

  try {
    const response = await window.Auth.apiFetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "Unable to save car record.");
    }

    await loadCars();
    resetCarForm(
      `Car <strong>${escapeHtml(result.car?.car_number || payload.car_number)}</strong> is assigned to its selected provider. Choose a driver separately on each duty slip.`,
      "success",
    );
  } catch (error) {
    if (error.message === "AUTH_REQUIRED") {
      return;
    }
    setCarStatus(escapeHtml(error.message), "error");
  }
});

filterForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await loadDashboard();
});

cancelCarEditButton.addEventListener("click", () => {
  resetCarForm();
});

resetFiltersButton.addEventListener("click", async () => {
  filterSlip.value = "";
  filterDate.value = "";
  await loadDashboard();
});

closeModal.addEventListener("click", () => {
  imageModal.classList.add("hidden");
});

imageModal.addEventListener("click", (event) => {
  if (event.target === imageModal) {
    imageModal.classList.add("hidden");
  }
});

window.Auth.attachLogout();
resetCarForm();
loadCars();
loadDashboard();
window.setInterval(loadDashboard, 15000);
