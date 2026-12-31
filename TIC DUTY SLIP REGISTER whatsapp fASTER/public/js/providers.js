const providerForm = document.getElementById("provider-form");
const carForm = document.getElementById("car-form");
const driverForm = document.getElementById("driver-form");
const moduleStatus = document.getElementById("module-status");
const providerList = document.getElementById("provider-list");
const carList = document.getElementById("car-list");
const driverList = document.getElementById("driver-list");
const providerSelect = carForm.elements.providerId;
const historyBox = document.getElementById("provider-history");
const moduleState = { providers: [], cars: [], drivers: [], providerEdit: "", carEdit: "", driverEdit: "" };

function esc(value) { return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;"); }
function status(message, type = "info") { moduleStatus.className = `status-banner ${type}`; moduleStatus.textContent = message; }
async function api(path, options = {}) {
  const response = await window.Auth.apiFetch(path, options);
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "The request could not be completed.");
  return payload;
}
function bodyOf(form) { return Object.fromEntries(new FormData(form)); }

function renderProviderSelect() {
  const current = providerSelect.value;
  providerSelect.innerHTML = ['<option value="">Select provider</option>', ...moduleState.providers.filter((p) => p.isActive).map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`)].join("");
  if (moduleState.providers.some((p) => p.id === current && p.isActive)) providerSelect.value = current;
  const filter = document.getElementById("car-filter");
  const filterValue = filter.value;
  filter.innerHTML = ['<option value="all">All providers</option>', ...moduleState.providers.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`)].join("");
  filter.value = moduleState.providers.some((p) => p.id === filterValue) ? filterValue : "all";
}
function renderProviders() {
  const query = document.getElementById("provider-search").value.trim().toLowerCase();
  const filter = document.getElementById("provider-filter").value;
  const found = moduleState.providers.filter((p) => `${p.name} ${p.contactNumber}`.toLowerCase().includes(query) && (filter === "all" || (filter === "active") === p.isActive));
  providerList.innerHTML = found.length ? found.map((p) => `<div class="record-row"><div><strong>${esc(p.name)}</strong><div class="subtle">${esc(p.contactNumber)} · ${p.isActive ? "Active" : "Inactive"} · ${p.carCount || 0} cars · ${p.slipCount || 0} slips</div></div><div class="record-actions"><button class="ghost-button" data-provider-edit="${esc(p.id)}">Edit</button><button class="ghost-button" data-provider-status="${esc(p.id)}">${p.isActive ? "Deactivate" : "Activate"}</button><button class="ghost-button" data-history="${esc(p.id)}">View history</button><button class="ghost-button" data-workbook="${esc(p.id)}">Excel file</button><button class="ghost-button" data-retry="${esc(p.id)}">Retry Excel sync</button></div></div>`).join("") : '<div class="empty-state">No provider records match. Add a provider above using their real contact number.</div>';
  renderProviderSelect();
}
function renderCars() {
  const query = document.getElementById("car-search").value.trim().toLowerCase();
  const providerFilter = document.getElementById("car-filter").value;
  const found = moduleState.cars.filter((c) => `${c.car_number} ${c.model || ""}`.toLowerCase().includes(query) && (providerFilter === "all" || c.providerId === providerFilter));
  carList.innerHTML = found.length ? found.map((c) => {
    const provider = moduleState.providers.find((p) => p.id === c.providerId);
    const legacy = !c.providerId;
    return `<div class="record-row"><div><strong>${esc(c.car_number)}</strong> · ${esc(c.model || "Legacy model not recorded")}<div class="subtle">${esc(provider?.name || (legacy ? "Needs provider assignment" : "Unknown provider"))} · ${c.isActive === false ? "Inactive" : "Active"}</div></div><div class="record-actions"><button class="ghost-button" data-car-edit="${esc(c.car_number)}">Edit</button></div></div>`;
  }).join("") : '<div class="empty-state">No cars are registered.</div>';
}
function renderDrivers() {
  const query = document.getElementById("driver-search").value.trim().toLowerCase();
  const filter = document.getElementById("driver-filter").value;
  const found = moduleState.drivers.filter((d) => `${d.name} ${d.contactNumber}`.toLowerCase().includes(query) && (filter === "all" || (filter === "active") === d.isActive));
  driverList.innerHTML = found.length ? found.map((d) => `<div class="record-row"><div><strong>${esc(d.name)}</strong><div class="subtle">${esc(d.contactNumber)} · ${d.isActive ? "Active" : "Inactive"}</div></div><div class="record-actions"><button class="ghost-button" data-driver-edit="${esc(d.id)}">Edit</button><button class="ghost-button" data-driver-status="${esc(d.id)}">${d.isActive ? "Deactivate" : "Activate"}</button><button class="ghost-button" data-driver-history="${esc(d.id)}">Assignment history</button></div></div>`).join("") : '<div class="empty-state">No driver records match.</div>';
}
async function refresh() {
  try {
    const [providersPayload, carsPayload, driversPayload] = await Promise.all([api("/api/providers"), api("/api/cars"), api("/api/drivers")]);
    moduleState.providers = providersPayload.providers || [];
    moduleState.cars = carsPayload.cars || [];
    moduleState.drivers = driversPayload.drivers || [];
    renderProviders(); renderCars(); renderDrivers();
    status("Provider, car, and driver records are up to date.", "success");
  } catch (error) { status(error.message, "error"); }
}

providerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const payload = bodyOf(providerForm);
    const result = await api(moduleState.providerEdit ? `/api/providers/${encodeURIComponent(moduleState.providerEdit)}` : "/api/providers", { method: moduleState.providerEdit ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    moduleState.providerEdit = ""; providerForm.reset(); document.getElementById("cancel-provider-edit").hidden = true;
    status(result.workbookStatus === "pending" ? "Provider saved. Workbook creation needs a retry." : "Provider saved. Its separate provider workbook is ready.", result.workbookStatus === "pending" ? "info" : "success"); await refresh();
  } catch (error) { status(error.message, "error"); }
});
document.getElementById("cancel-provider-edit").addEventListener("click", () => { moduleState.providerEdit = ""; providerForm.reset(); document.getElementById("cancel-provider-edit").hidden = true; });

carForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const payload = bodyOf(carForm); payload.isActive = payload.isActive === "true";
    const path = moduleState.carEdit ? `/api/cars/${encodeURIComponent(moduleState.carEdit)}` : "/api/cars";
    await api(path, { method: moduleState.carEdit ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    moduleState.carEdit = ""; carForm.reset(); document.getElementById("cancel-car-edit").hidden = true;
    status("Car saved under its selected provider.", "success"); await refresh();
  } catch (error) { status(error.message, "error"); }
});
document.getElementById("cancel-car-edit").addEventListener("click", () => { moduleState.carEdit = ""; carForm.reset(); document.getElementById("cancel-car-edit").hidden = true; });

driverForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const payload = bodyOf(driverForm);
    await api(moduleState.driverEdit ? `/api/drivers/${encodeURIComponent(moduleState.driverEdit)}` : "/api/drivers", { method: moduleState.driverEdit ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    moduleState.driverEdit = ""; driverForm.reset(); document.getElementById("cancel-driver-edit").hidden = true;
    status("Driver saved.", "success"); await refresh();
  } catch (error) { status(error.message, "error"); }
});
document.getElementById("cancel-driver-edit").addEventListener("click", () => { moduleState.driverEdit = ""; driverForm.reset(); document.getElementById("cancel-driver-edit").hidden = true; });

document.addEventListener("click", async (event) => {
  const button = event.target.closest("button"); if (!button) return;
  try {
    if (button.dataset.providerEdit) {
      const p = moduleState.providers.find((item) => item.id === button.dataset.providerEdit); moduleState.providerEdit = p.id;
      providerForm.elements.name.value = p.name; providerForm.elements.contactNumber.value = p.contactNumber; document.getElementById("cancel-provider-edit").hidden = false; providerForm.scrollIntoView({ behavior: "smooth" });
    } else if (button.dataset.providerStatus) {
      const p = moduleState.providers.find((item) => item.id === button.dataset.providerStatus); await api(`/api/providers/${encodeURIComponent(p.id)}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isActive: !p.isActive }) }); await refresh();
    } else if (button.dataset.carEdit) {
      const c = moduleState.cars.find((item) => item.car_number === button.dataset.carEdit);
      moduleState.carEdit = c.car_number; carForm.elements.car_number.value = c.car_number; carForm.elements.model.value = c.model || ""; carForm.elements.providerId.value = c.providerId || ""; carForm.elements.isActive.value = String(c.isActive !== false); document.getElementById("cancel-car-edit").hidden = false;
      if (!c.providerId) status("Legacy car retained. Confirm its real provider and model before saving the assignment.", "info");
    } else if (button.dataset.driverEdit) {
      const d = moduleState.drivers.find((item) => item.id === button.dataset.driverEdit); moduleState.driverEdit = d.id; driverForm.elements.name.value = d.name; driverForm.elements.contactNumber.value = d.contactNumber; document.getElementById("cancel-driver-edit").hidden = false;
    } else if (button.dataset.driverStatus) {
      const d = moduleState.drivers.find((item) => item.id === button.dataset.driverStatus); await api(`/api/drivers/${encodeURIComponent(d.id)}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isActive: !d.isActive }) }); await refresh();
    } else if (button.dataset.driverHistory) {
      const result = await api(`/api/drivers/${encodeURIComponent(button.dataset.driverHistory)}`);
      historyBox.innerHTML = `<article class="card"><h3>${esc(result.driver.name)} · ${esc(result.driver.contactNumber)}</h3><h4>Duty Slip Assignments</h4>${result.slips.length ? result.slips.map((s) => `<p>${esc(s.slipNo)} · ${esc(s.dutyDate)} · ${esc(s.providerName)} · ${esc(s.carNumber)}</p>`).join("") : "<p>No duty slip assignments recorded.</p>"}</article>`;
      document.getElementById("history").scrollIntoView({ behavior: "smooth" });
    } else if (button.dataset.workbook) {
      const link = document.createElement("a"); link.href = `/api/providers/${encodeURIComponent(button.dataset.workbook)}/workbook`; link.download = ""; document.body.append(link); link.click(); link.remove();
    } else if (button.dataset.retry) {
      const result = await api(`/api/providers/${encodeURIComponent(button.dataset.retry)}/workbook/retry`, { method: "POST" }); status(result.message, "success");
    } else if (button.dataset.history) {
      const result = await api(`/api/providers/${encodeURIComponent(button.dataset.history)}`); const p = result.provider;
      historyBox.innerHTML = `<article class="card"><h3>${esc(p.name)} · ${esc(p.contactNumber)}</h3><h4>Cars</h4>${result.cars.length ? result.cars.map((c) => `<p>${esc(c.car_number)} · ${esc(c.model || "Legacy model not recorded")}</p>`).join("") : "<p>No cars associated.</p>"}<h4>Duty Slips</h4>${result.slips.length ? result.slips.map((s) => `<p>${esc(s.slipNo)} · ${esc(s.dutyDate)} · ${esc(s.carNumber)} · ${esc(s.driverName)}</p>`).join("") : "<p>No duty slips recorded.</p>"}</article>`;
      document.getElementById("history").scrollIntoView({ behavior: "smooth" });
    }
  } catch (error) { status(error.message, "error"); }
});
document.getElementById("provider-search").addEventListener("input", renderProviders);
document.getElementById("provider-filter").addEventListener("change", renderProviders);
document.getElementById("driver-search").addEventListener("input", renderDrivers);
document.getElementById("driver-filter").addEventListener("change", renderDrivers);
document.getElementById("car-search").addEventListener("input", renderCars);
document.getElementById("car-filter").addEventListener("change", renderCars);
window.Auth.getSession().then((session) => { if (!session.isAdmin) { window.location.assign("/"); return; } refresh(); }).catch(() => {});
window.Auth.attachLogout();
