const employeeForm = document.getElementById("employee-form");
const employeeStatus = document.getElementById("employee-status");
const employeeList = document.getElementById("employee-list");
const employeeCount = document.getElementById("employee-count");
const saveEmployeeButton = document.getElementById("save-employee-button");
const cancelEmployeeEditButton = document.getElementById("cancel-employee-edit");
const employeeUsernameInput = document.getElementById("employee-username");
const employeePasswordInput = document.getElementById("employee-password");

const state = {
  employees: [],
  editingEmployeeId: "",
};

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function setEmployeeStatus(message, type = "info") {
  employeeStatus.className = `status-banner ${type}`;
  employeeStatus.innerHTML = message;
}

function unlockAdminEntryField(event) {
  event.currentTarget.removeAttribute("readonly");
}

function resetEmployeeForm(
  message = "Passwords are stored as one-way hashes. Set a password when adding a user, or enter a new one to reset it.",
  type = "info",
) {
  state.editingEmployeeId = "";
  employeeForm.reset();
  employeePasswordInput.required = true;
  employeePasswordInput.placeholder = "Set a password for this User";
  saveEmployeeButton.textContent = "Add User";
  cancelEmployeeEditButton.hidden = true;
  setEmployeeStatus(message, type);
}

function startEditingEmployee(employeeId) {
  const employee = state.employees.find((item) => item.id === employeeId);
  if (!employee) {
    return;
  }

  state.editingEmployeeId = employee.id;
  employeeUsernameInput.value = employee.username;
  employeePasswordInput.value = "";
  employeePasswordInput.required = false;
  employeePasswordInput.placeholder = "Leave blank to keep the current password";
  saveEmployeeButton.textContent = "Save Changes";
  cancelEmployeeEditButton.hidden = false;
  setEmployeeStatus(
    `Editing User <strong>${escapeHtml(employee.username)}</strong>. Leave the password blank to keep the current login password; enter a new password to reset it.`,
    "info",
  );
}

function renderEmployees(employees = []) {
  employeeCount.textContent = `${employees.length} ${employees.length === 1 ? "User" : "Users"}`;

  if (!employees.length) {
    employeeList.innerHTML = '<div class="empty-state">No Users added yet.</div>';
    return;
  }

  employeeList.innerHTML = employees
    .map(
      (employee) => {
        return `
        <article class="dashboard-item">
          <div class="dashboard-top">
            <div>
              <h3>${escapeHtml(employee.username)}</h3>
            </div>
            <span class="chip pending">User</span>
          </div>
          <div class="detail-list">
            <span><strong>Password:</strong> Never displayed</span>
            <span><strong>Login:</strong> ${employee.passwordConfigured ? "Configured" : "Not set"}</span>
            <span><strong>Updated At:</strong> ${escapeHtml(employee.updatedAt || employee.createdAt || "-")}</span>
          </div>
          <div class="button-row">
            <button
              type="button"
              class="ghost-button inline-button"
              data-edit-employee="${escapeHtml(employee.id)}"
            >
              Edit
            </button>
          </div>
        </article>
      `;
      },
    )
    .join("");

  employeeList.querySelectorAll("[data-edit-employee]").forEach((button) => {
    button.addEventListener("click", () => {
      startEditingEmployee(button.dataset.editEmployee);
    });
  });
}

async function loadEmployees() {
  try {
    const response = await window.Auth.apiFetch("/api/employees");
    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.error || "Unable to load Users.");
    }

    state.employees = payload.employees || [];
    renderEmployees(state.employees);
  } catch (error) {
    if (error.message === "AUTH_REQUIRED") {
      return;
    }
    employeeList.innerHTML = '<div class="empty-state">Unable to load User access right now.</div>';
    setEmployeeStatus(escapeHtml(error.message), "error");
  }
}

employeeForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const username = employeeUsernameInput.value.trim();
  const payload = {
    username,
    password: employeePasswordInput.value.trim(),
  };
  const isEditing = Boolean(state.editingEmployeeId);
  const url = isEditing
    ? `/api/employees/${encodeURIComponent(state.editingEmployeeId)}`
    : "/api/employees";
  const method = isEditing ? "PUT" : "POST";

  setEmployeeStatus(
    isEditing ? "Updating User access..." : "Saving User access...",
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
      throw new Error(result.error || "Unable to save User access.");
    }

    await loadEmployees();
    resetEmployeeForm(
      `User <strong>${escapeHtml(result.employee?.username || payload.username)}</strong> saved successfully.`,
      "success",
    );
  } catch (error) {
    if (error.message === "AUTH_REQUIRED") {
      return;
    }
    setEmployeeStatus(escapeHtml(error.message), "error");
  }
});

cancelEmployeeEditButton.addEventListener("click", () => {
  resetEmployeeForm();
});

employeeUsernameInput.addEventListener("focus", unlockAdminEntryField);
employeeUsernameInput.addEventListener("pointerdown", unlockAdminEntryField);
employeePasswordInput.addEventListener("focus", unlockAdminEntryField);
employeePasswordInput.addEventListener("pointerdown", unlockAdminEntryField);

window.Auth.attachLogout();
resetEmployeeForm();
loadEmployees();
