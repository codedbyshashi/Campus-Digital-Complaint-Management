import React from "react";

export default function StatusBadge({ status, overdue }) {
  const cls =
    status === "CLOSED" || status === "RESOLVED"
      ? "status-badge resolved"
      : overdue
        ? "status-badge overdue"
        : status === "ON_HOLD"
          ? "status-badge hold"
          : status === "IN_PROGRESS"
            ? "status-badge progress"
            : "status-badge new";

  return (
    <span className={cls}>
      <span className="status-dot" />
      {formatStatusLabel(status)}
      {overdue ? " · Overdue" : ""}
    </span>
  );
}

function formatStatusLabel(status) {
  return String(status || "")
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");
}
