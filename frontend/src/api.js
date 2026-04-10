export async function apiFetch(path, options = {}) {
  const res = await fetch(path, {
    credentials: "include",
    ...options,
    headers: {
      ...(options.headers || {}),
    },
  });

  if (res.status === 204) return null;

  const contentType = res.headers.get("content-type") || "";
  const isJson = contentType.includes("application/json");
  const body = isJson ? await res.json() : await res.text();

  if (!res.ok) {
    const message = isJson ? formatApiError(body) : formatHttpError(body, res.status, res.statusText);
    const err = new Error(message);
    err.status = res.status;
    err.body = body;
    throw err;
  }

  return body;
}

export function postJson(path, data) {
  return apiFetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

export function postForm(path, formData) {
  return apiFetch(path, {
    method: "POST",
    body: formData,
  });
}

export function patchForm(path, formData) {
  return apiFetch(path, { method: "PATCH", body: formData });
}

export function patchJson(path, data) {
  return apiFetch(path, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

function formatApiError(body) {
  if (!body || typeof body !== "object") return "Request failed";

  const violations = Array.isArray(body.violations) ? body.violations : [];
  if (violations.length > 0) {
    return violations
      .map((violation) => `${labelForField(violation.field)}: ${violation.message}`)
      .join(", ");
  }

  return body.message || "Request failed";
}

function formatHttpError(body, status, statusText) {
  const plainText = typeof body === "string" ? body.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() : "";
  if (plainText && plainText.length <= 140) {
    return plainText;
  }
  if (status === 404) {
    return "Requested service was not found. Restart the backend if you recently added this feature.";
  }
  if (status && statusText) {
    return `${status} ${statusText}`;
  }
  return "Request failed";
}

function labelForField(field) {
  const labels = {
    fullName: "Full name",
    email: "Email",
    password: "Password",
    department: "Department",
    title: "Title",
    category: "Category",
    description: "Description",
    priority: "Priority",
    reason: "Reason",
  };

  return labels[field] || field || "Field";
}
