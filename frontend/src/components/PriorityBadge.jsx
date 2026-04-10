import React from "react";

const PRIORITY_META = {
  LOW: { className: "priority-badge low", label: "Low" },
  MEDIUM: { className: "priority-badge medium", label: "Medium" },
  HIGH: { className: "priority-badge high", label: "High" },
  URGENT: { className: "priority-badge urgent", label: "Urgent" },
};

export default function PriorityBadge({ priority }) {
  const meta = PRIORITY_META[priority] || { className: "priority-badge", label: priority || "Unknown" };

  return (
    <span className={meta.className}>
      <span className="priority-dot" />
      {meta.label}
    </span>
  );
}
