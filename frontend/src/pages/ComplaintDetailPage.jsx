import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiFetch, patchForm, patchJson, postForm, postJson } from "../api.js";
import { useAuth } from "../state/AuthContext.jsx";
import StatusBadge from "../components/StatusBadge.jsx";

const NEXT_STATUSES = {
  NEW: ["IN_PROGRESS", "ON_HOLD"],
  IN_PROGRESS: ["ON_HOLD", "RESOLVED"],
  ON_HOLD: ["IN_PROGRESS", "RESOLVED"],
  RESOLVED: ["CLOSED"],
  CLOSED: [],
};

export default function ComplaintDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [complaint, setComplaint] = useState(null);
  const [error, setError] = useState("");
  const [admins, setAdmins] = useState([]);

  const [newStatus, setNewStatus] = useState("");
  const [remarks, setRemarks] = useState("");
  const [proof, setProof] = useState(null);
  const [busy, setBusy] = useState(false);
  const [statusSuccess, setStatusSuccess] = useState("");

  const [commentMessage, setCommentMessage] = useState("");
  const [commentAttachment, setCommentAttachment] = useState(null);
  const [commentBusy, setCommentBusy] = useState(false);
  const [commentSuccess, setCommentSuccess] = useState("");

  const [feedbackRating, setFeedbackRating] = useState("5");
  const [feedbackComment, setFeedbackComment] = useState("");
  const [feedbackBusy, setFeedbackBusy] = useState(false);
  const [feedbackSuccess, setFeedbackSuccess] = useState("");
  const [escalationReason, setEscalationReason] = useState("");
  const [escalationAttachment, setEscalationAttachment] = useState(null);
  const [escalationBusy, setEscalationBusy] = useState(false);
  const [escalationSuccess, setEscalationSuccess] = useState("");

  const [assignedAdminId, setAssignedAdminId] = useState("");
  const [deadlineValue, setDeadlineValue] = useState("");
  const [warningMessage, setWarningMessage] = useState("");
  const [controlSuccess, setControlSuccess] = useState("");
  const [assignBusy, setAssignBusy] = useState(false);
  const [deadlineBusy, setDeadlineBusy] = useState(false);
  const [warningBusy, setWarningBusy] = useState(false);

  async function refresh() {
    setError("");
    try {
      const data = await apiFetch(`/api/complaints/${id}`);
      setComplaint(data);
      setNewStatus("");
      setRemarks("");
      setProof(null);
      setEscalationAttachment(null);
      setAssignedAdminId(data.assignedAdminId ? String(data.assignedAdminId) : "");
      setDeadlineValue(toLocalDateTimeValue(data.slaDueAt));
    } catch (e) {
      setError(e.message || "Failed to load complaint");
    }
  }

  useEffect(() => {
    setStatusSuccess("");
    setCommentSuccess("");
    setFeedbackSuccess("");
    setEscalationSuccess("");
    setControlSuccess("");
    refresh().catch(() => {});
  }, [id]);

  useEffect(() => {
    if (user?.role !== "SUPER_ADMIN") return;
    apiFetch("/api/super-admin/admins")
      .then(setAdmins)
      .catch(() => {});
  }, [user?.role]);

  const nextOptions = useMemo(() => {
    if (!complaint) return [];
    return NEXT_STATUSES[complaint.status] || [];
  }, [complaint?.status]);

  const availableAdmins = useMemo(() => {
    if (!complaint) return [];
    return admins.filter((admin) => admin.enabled && admin.department?.toLowerCase() === complaint.category.toLowerCase());
  }, [admins, complaint]);

  const latestAdminAttachment = useMemo(() => {
    if (!complaint?.comments?.length) return null;
    return [...complaint.comments].reverse().find((item) => item.authorRole === "ADMIN" && item.attachmentAvailable) || null;
  }, [complaint]);

  const latestStudentAttachment = useMemo(() => {
    if (!complaint?.comments?.length) return null;
    return [...complaint.comments].reverse().find((item) => item.authorRole === "STUDENT" && item.attachmentAvailable) || null;
  }, [complaint]);

  async function updateStatus(e) {
    e.preventDefault();
    if (!newStatus) return;
    setBusy(true);
    setError("");
    setStatusSuccess("");
    try {
      const fd = new FormData();
      fd.append("newStatus", newStatus);
      if (remarks) fd.append("remarks", remarks);
      if (proof) fd.append("proof", proof);
      await patchForm(`/api/admin/complaints/${id}/status`, fd);
      setStatusSuccess(`Complaint moved to ${formatLabel(newStatus)} successfully.`);
      await refresh();
    } catch (e2) {
      setError(e2.message || "Failed to update status");
    } finally {
      setBusy(false);
    }
  }

  async function addComment(e) {
    e.preventDefault();
    setCommentBusy(true);
    setError("");
    setCommentSuccess("");
    try {
      const fd = new FormData();
      if (commentMessage.trim()) fd.append("message", commentMessage.trim());
      if (commentAttachment) fd.append("attachment", commentAttachment);
      await postForm(`/api/complaints/${id}/comments`, fd);
      setCommentMessage("");
      setCommentAttachment(null);
      setCommentSuccess("Comment posted successfully.");
      await refresh();
    } catch (e2) {
      setError(e2.message || "Failed to add comment");
    } finally {
      setCommentBusy(false);
    }
  }

  async function submitFeedback(e) {
    e.preventDefault();
    setFeedbackBusy(true);
    setError("");
    setFeedbackSuccess("");
    try {
      await postJson(`/api/complaints/${id}/feedback`, {
        rating: Number(feedbackRating),
        comment: feedbackComment,
      });
      setFeedbackSuccess("Feedback submitted successfully.");
      await refresh();
    } catch (e2) {
      setError(e2.message || "Failed to submit feedback");
    } finally {
      setFeedbackBusy(false);
    }
  }

  async function requestSuperAdminReview(e) {
    e.preventDefault();
    setEscalationBusy(true);
    setError("");
    setEscalationSuccess("");
    try {
      const formData = new FormData();
      formData.append("reason", escalationReason.trim());
      if (escalationAttachment) formData.append("attachment", escalationAttachment);
      await postForm(`/api/complaints/${id}/escalation`, formData);
      setEscalationReason("");
      setEscalationAttachment(null);
      setEscalationSuccess("Super admin review request submitted successfully.");
      await refresh();
    } catch (e2) {
      if (e2.status === 404) {
        setError("Super admin review endpoint is unavailable right now. Please restart the backend and try again.");
      } else {
        setError(e2.message || "Failed to request super admin review");
      }
    } finally {
      setEscalationBusy(false);
    }
  }

  async function assignAdmin() {
    setAssignBusy(true);
    setError("");
    setControlSuccess("");
    try {
      await patchJson(`/api/super-admin/complaints/${id}/assignment`, {
        adminId: assignedAdminId ? Number(assignedAdminId) : null,
      });
      await refresh();
      setControlSuccess(assignedAdminId ? "Admin assignment saved successfully." : "Complaint is now unassigned.");
    } catch (e2) {
      setError(e2.message || "Failed to assign admin");
    } finally {
      setAssignBusy(false);
    }
  }

  async function updateDeadline() {
    if (!deadlineValue) return;
    setDeadlineBusy(true);
    setError("");
    setControlSuccess("");
    try {
      await patchJson(`/api/super-admin/complaints/${id}/deadline`, {
        deadline: toInstantFromLocalDateTimeValue(deadlineValue),
      });
      await refresh();
      setControlSuccess("Resolution deadline updated successfully.");
    } catch (e2) {
      setError(e2.message || "Failed to update deadline");
    } finally {
      setDeadlineBusy(false);
    }
  }

  async function warnAdmin() {
    setWarningBusy(true);
    setError("");
    setControlSuccess("");
    try {
      await postJson(`/api/super-admin/complaints/${id}/warn`, { message: warningMessage });
      setWarningMessage("");
      setControlSuccess("Warning sent to the admin team.");
    } catch (e2) {
      setError(e2.message || "Failed to send warning");
    } finally {
      setWarningBusy(false);
    }
  }

  if (!complaint) {
    return (
      <div className="card">
        <div className="section-header">
          <div className="muted">Loading complaint...</div>
          <button onClick={() => refresh().catch(() => {})}>Refresh</button>
        </div>
        {error ? (
          <div className="error" style={{ marginTop: 10 }}>
            {error}
          </div>
        ) : null}
      </div>
    );
  }

  const home = user.role === "STUDENT" ? "/student" : user.role === "ADMIN" ? "/admin" : "/super-admin?tab=analytics";
  const proofRequired = (newStatus === "RESOLVED" || newStatus === "CLOSED") && !complaint.proofAvailable;
  const canSubmitFeedback = user.role === "STUDENT" && (complaint.status === "RESOLVED" || complaint.status === "CLOSED");
  const canUpdateStatus = user.role === "ADMIN";
  const deadlineChanged = deadlineValue !== toLocalDateTimeValue(complaint.slaDueAt);
  const adminHasResponded =
    !!complaint.assignedAdminId ||
    (complaint.history || []).some((item) => item.changedByRole === "ADMIN") ||
    (complaint.comments || []).some((item) => item.authorRole === "ADMIN");
  const canRequestEscalation = user.role === "STUDENT" && adminHasResponded && !complaint.escalationRequested;

  return (
    <div className="detail-page">
      <div className="card detail-hero">
        <div className="section-header">
          <div>
            <div className="muted detail-back">
              <Link to={home}>Back to dashboard</Link>
            </div>
            <h2 style={{ margin: "6px 0 0" }}>Complaint #{complaint.id}</h2>
            <div className="muted detail-subtitle">
              {canUpdateStatus
                ? "Assigned admins handle lifecycle changes and must upload proof when resolving the issue."
                : "Review complaint details, monitor progress, and coordinate resolution from this single workspace."}
            </div>
          </div>
          <div className="detail-toolbar">
            <StatusBadge status={complaint.status} overdue={complaint.overdue} />
            <button onClick={() => refresh().catch(() => {})}>Refresh</button>
          </div>
        </div>

        <div className="detail-meta-grid">
          <div className="detail-meta-card">
            <div className="detail-meta-label">Student</div>
            <div className="detail-meta-value">{complaint.createdByName}</div>
            <div className="muted detail-meta-note">{complaint.createdByEmail}</div>
          </div>
          <div className="detail-meta-card">
            <div className="detail-meta-label">Category</div>
            <div className="detail-meta-value">{complaint.category}</div>
          </div>
          <div className="detail-meta-card">
            <div className="detail-meta-label">Priority</div>
            <div className="detail-meta-value">{formatLabel(complaint.priority)}</div>
          </div>
          <div className="detail-meta-card">
            <div className="detail-meta-label">Assigned admin</div>
            <div className="detail-meta-value">{complaint.assignedAdminName || "Unassigned"}</div>
            {complaint.assignedAdminEmail ? <div className="muted detail-meta-note">{complaint.assignedAdminEmail}</div> : null}
          </div>
          <div className="detail-meta-card">
            <div className="detail-meta-label">SLA due</div>
            <div className="detail-meta-value">{new Date(complaint.slaDueAt).toLocaleString()}</div>
          </div>
          <div className="detail-meta-card">
            <div className="detail-meta-label">Super admin review</div>
            <div className="detail-meta-value">{complaint.escalationRequested ? "Requested" : "Not requested"}</div>
            <div className="muted detail-meta-note">
              {complaint.escalationRequestedAt
                ? new Date(complaint.escalationRequestedAt).toLocaleString()
                : "Available if the admin response does not resolve the issue."}
            </div>
          </div>
        </div>

        <div className="detail-content-grid">
          <div className="detail-surface">
            <div className="detail-section-title">Title</div>
            <div className="detail-title">{complaint.title}</div>
            <div className="detail-section-title" style={{ marginTop: 16 }}>
              Description
            </div>
            <div className="detail-description">
              <div style={{ whiteSpace: "pre-wrap" }}>{complaint.description}</div>
            </div>
          </div>

          <div className="detail-side-panel">
            <div className="detail-surface">
              <div className="detail-section-title">Handling summary</div>
              <div className="detail-list">
                <div className="detail-list-row">
                  <span className="muted">Current status</span>
                  <StatusBadge status={complaint.status} overdue={complaint.overdue} />
                </div>
                <div className="detail-list-row">
                  <span className="muted">Resolution proof</span>
                  <span>{complaint.proofAvailable ? "Uploaded" : "Pending"}</span>
                </div>
                <div className="detail-list-row">
                  <span className="muted">Assigned admin</span>
                  <span>{complaint.assignedAdminName || "Not assigned yet"}</span>
                </div>
                <div className="detail-list-row">
                  <span className="muted">Super admin review</span>
                  <span>{complaint.escalationRequested ? "Requested" : "Not requested"}</span>
                </div>
              </div>
              {complaint.proofAvailable ? (
                <a className="detail-link" href={`/api/complaints/${complaint.id}/proof`} target="_blank" rel="noreferrer">
                  View resolution proof
                </a>
              ) : (
                <div className="notice-muted">Only the assigned admin can upload proof when the complaint is resolved or closed.</div>
              )}
              {complaint.escalationRequested && complaint.escalationReason ? (
                <div className="detail-escalation-note">
                  <strong>Reason shared with super admin</strong>
                  <div style={{ whiteSpace: "pre-wrap" }}>{complaint.escalationReason}</div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {error ? <div className="card error">{error}</div> : null}

      {(canUpdateStatus || user.role === "SUPER_ADMIN") ? (
        <div className="detail-actions-grid">
          {canUpdateStatus ? (
            <div className="card detail-action-card">
              <h3 style={{ marginTop: 0 }}>Admin resolution update</h3>
              <div className="notice-muted">Only Admin can move the complaint through lifecycle stages and attach proof for RESOLVED or CLOSED.</div>
              {statusSuccess ? <div className="success-banner">{statusSuccess}</div> : null}
              {nextOptions.length === 0 ? (
                <div className="muted">No further transitions available.</div>
              ) : (
                <form onSubmit={updateStatus} style={{ display: "grid", gap: 12 }}>
                  <div className="row">
                    <div>
                      <label>New status</label>
                      <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
                        <option value="">Select</option>
                        {nextOptions.map((statusValue) => (
                          <option key={statusValue} value={statusValue}>
                            {statusValue}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label>Proof upload</label>
                      <input type="file" accept="image/*,video/*" onChange={(e) => setProof(e.target.files?.[0] || null)} />
                      {proofRequired && !proof ? <div className="error">Proof is required for this transition.</div> : null}
                    </div>
                  </div>
                  <div>
                    <label>Remarks</label>
                    <textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Optional internal remarks for the audit log" />
                  </div>
                  <button className="primary" disabled={busy || !newStatus || (proofRequired && !proof)}>
                    {busy ? "Updating..." : "Update status"}
                  </button>
                </form>
              )}
            </div>
          ) : null}

          {user.role === "SUPER_ADMIN" ? (
            <div className="card detail-action-card">
              <h3 style={{ marginTop: 0 }}>Super Admin controls</h3>
              {complaint.escalationRequested ? (
                <div className="detail-escalation-note">
                  <strong>Student requested super admin review</strong>
                  <div className="muted">
                    {complaint.escalationRequestedAt ? new Date(complaint.escalationRequestedAt).toLocaleString() : ""}
                  </div>
                  {complaint.escalationReason ? <div style={{ whiteSpace: "pre-wrap", marginTop: 8 }}>{complaint.escalationReason}</div> : null}
                </div>
              ) : null}
              <div className="notice-muted">Super Admin can assign admins, adjust deadlines, and send warnings, but proof submission and status updates remain admin responsibilities.</div>
              {controlSuccess ? <div className="success-banner">{controlSuccess}</div> : null}
              <div className="row">
                <div className="detail-control-group">
                  <label>Assign admin</label>
                  <select value={assignedAdminId} onChange={(e) => setAssignedAdminId(e.target.value)}>
                    <option value="">Unassigned</option>
                    {availableAdmins.map((admin) => (
                      <option key={admin.id} value={admin.id}>
                        {admin.fullName} ({admin.department})
                      </option>
                    ))}
                  </select>
                  <button type="button" className="primary" style={{ marginTop: 10 }} onClick={() => assignAdmin().catch(() => {})} disabled={assignBusy}>
                    {assignBusy ? "Saving..." : "Save assignment"}
                  </button>
                </div>
                <div className="detail-control-group">
                  <label>Resolution deadline</label>
                  <input type="datetime-local" step="1" value={deadlineValue} onChange={(e) => setDeadlineValue(e.target.value)} />
                  <div className="notice-muted">The current deadline keeps seconds so updating it does not shift the original time.</div>
                  <button type="button" className="primary" style={{ marginTop: 10 }} onClick={() => updateDeadline().catch(() => {})} disabled={deadlineBusy || !deadlineValue || !deadlineChanged}>
                    {deadlineBusy ? "Saving..." : deadlineChanged ? "Update deadline" : "Deadline up to date"}
                  </button>
                </div>
              </div>
              <div className="detail-control-group">
                <label>Warning message for admins</label>
                <textarea value={warningMessage} onChange={(e) => setWarningMessage(e.target.value)} placeholder="Optional custom warning for overdue or critical complaints" />
                <button type="button" style={{ marginTop: 10 }} onClick={() => warnAdmin().catch(() => {})} disabled={warningBusy}>
                  {warningBusy ? "Sending..." : "Send warning"}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {user.role === "STUDENT" ? (
        <div className="card detail-action-card">
          <h3 style={{ marginTop: 0 }}>Student escalation</h3>
          {complaint.escalationRequested ? (
            <div className="detail-escalation-note">
              <strong>Super admin review requested</strong>
              <div className="muted">
                Requested on {complaint.escalationRequestedAt ? new Date(complaint.escalationRequestedAt).toLocaleString() : "-"}
              </div>
              {complaint.escalationReason ? <div style={{ whiteSpace: "pre-wrap", marginTop: 8 }}>{complaint.escalationReason}</div> : null}
            </div>
          ) : canRequestEscalation ? (
            <form onSubmit={requestSuperAdminReview} style={{ display: "grid", gap: 12 }}>
              <div className="notice-muted">
                Not satisfied with the admin response? Request a super admin review and explain what still needs attention.
              </div>
              {escalationSuccess ? <div className="success-banner">{escalationSuccess}</div> : null}
              <div className="detail-meta-grid escalation-evidence-grid">
                <div className="detail-meta-card">
                  <div className="detail-meta-label">Admin submitted evidence</div>
                  {complaint.proofAvailable ? (
                    <a className="detail-link" href={`/api/complaints/${complaint.id}/proof`} target="_blank" rel="noreferrer">
                      View admin proof
                    </a>
                  ) : latestAdminAttachment ? (
                    <a
                      className="detail-link"
                      href={`/api/complaints/${complaint.id}/comments/${latestAdminAttachment.id}/attachment`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      View admin attachment
                    </a>
                  ) : (
                    <div className="notice-muted">No admin image or video has been attached yet.</div>
                  )}
                </div>
                <div className="detail-meta-card">
                  <div className="detail-meta-label">Current image / video</div>
                  <input type="file" accept="image/*,video/*" onChange={(e) => setEscalationAttachment(e.target.files?.[0] || null)} />
                  {escalationAttachment ? (
                    <div className="muted">Selected: {escalationAttachment.name}</div>
                  ) : latestStudentAttachment ? (
                    <a
                      href={`/api/complaints/${complaint.id}/comments/${latestStudentAttachment.id}/attachment`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      View latest student attachment
                    </a>
                  ) : (
                    <div className="notice-muted">Upload the latest photo or video if the issue is still unresolved.</div>
                  )}
                </div>
              </div>
              <div>
                <label>Reason for escalation</label>
                <textarea
                  value={escalationReason}
                  onChange={(e) => setEscalationReason(e.target.value)}
                  placeholder="Describe why the super admin should review this complaint."
                  required
                />
              </div>
              <button className="primary" disabled={escalationBusy || !escalationReason.trim()}>
                {escalationBusy ? "Submitting..." : "Request super admin review"}
              </button>
            </form>
          ) : (
            <div className="notice-muted">Escalation becomes available after an admin has been assigned or has responded to the complaint.</div>
          )}
        </div>
      ) : null}

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Lifecycle and audit log</h3>
        {complaint.history?.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Status change</th>
                  <th>By</th>
                  <th>Remarks</th>
                  <th>Proof</th>
                </tr>
              </thead>
              <tbody>
                {complaint.history.map((historyItem) => (
                  <tr key={historyItem.id}>
                    <td className="muted">{new Date(historyItem.changedAt).toLocaleString()}</td>
                    <td>{`${historyItem.previousStatus ? formatLabel(historyItem.previousStatus) : "-"} -> ${formatLabel(historyItem.newStatus)}`}</td>
                    <td className="muted">
                      {historyItem.changedByName} ({historyItem.changedByRole})
                    </td>
                    <td className="muted">{historyItem.remarks || ""}</td>
                    <td>{historyItem.proofProvided ? "Yes" : "No"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="muted">No history yet.</div>
        )}
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Comments and evidence</h3>
        {complaint.comments?.length ? (
          <div className="comment-list">
            {complaint.comments.map((comment) => (
              <div key={comment.id} className="comment-card">
                <div className="comment-header">
                  <div>
                    <strong>{comment.authorName}</strong>
                    <span className="muted"> ({comment.authorRole})</span>
                  </div>
                  <div className="muted">{new Date(comment.createdAt).toLocaleString()}</div>
                </div>
                {comment.message ? <div style={{ whiteSpace: "pre-wrap", marginTop: 8 }}>{comment.message}</div> : null}
                {comment.attachmentAvailable ? (
                  <div style={{ marginTop: 8 }}>
                    <a href={`/api/complaints/${complaint.id}/comments/${comment.id}/attachment`} target="_blank" rel="noreferrer">
                      View attachment{comment.attachmentOriginalName ? ` - ${comment.attachmentOriginalName}` : ""}
                    </a>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        ) : (
          <div className="muted">No comments or additional evidence yet.</div>
        )}

        <form onSubmit={addComment} style={{ display: "grid", gap: 12, marginTop: 14 }}>
          {commentSuccess ? <div className="success-banner">{commentSuccess}</div> : null}
          <div>
            <label>Add comment or evidence</label>
            <textarea value={commentMessage} onChange={(e) => setCommentMessage(e.target.value)} placeholder="Share an update, ask a question, or attach more evidence." />
          </div>
          <div>
            <label>Attachment</label>
            <input type="file" accept="image/*,video/*" onChange={(e) => setCommentAttachment(e.target.files?.[0] || null)} />
          </div>
          <button className="primary" disabled={commentBusy || (!commentMessage.trim() && !commentAttachment)}>
            {commentBusy ? "Posting..." : "Post comment"}
          </button>
        </form>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Feedback</h3>
        {complaint.feedback ? (
          <div className="feedback-card">
            <div style={{ fontSize: 18 }} aria-label={`${complaint.feedback.rating} out of 5 stars`}>
              {formatRatingStars(complaint.feedback.rating)}
            </div>
            <div className="muted">Submitted by {complaint.feedback.studentName} on {new Date(complaint.feedback.submittedAt).toLocaleString()}</div>
            {complaint.feedback.comment ? <div style={{ marginTop: 10, whiteSpace: "pre-wrap" }}>{complaint.feedback.comment}</div> : null}
          </div>
        ) : canSubmitFeedback ? (
          <form onSubmit={submitFeedback} style={{ display: "grid", gap: 12 }}>
            {feedbackSuccess ? <div className="success-banner">{feedbackSuccess}</div> : null}
            <div>
              <label>Rating</label>
              <select value={feedbackRating} onChange={(e) => setFeedbackRating(e.target.value)}>
                {[5, 4, 3, 2, 1].map((value) => (
                  <option key={value} value={value}>
                    {value} / 5
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label>Feedback</label>
              <textarea value={feedbackComment} onChange={(e) => setFeedbackComment(e.target.value)} placeholder="Share how satisfied you are with the resolution." />
            </div>
            <button className="primary" disabled={feedbackBusy}>
              {feedbackBusy ? "Submitting..." : "Submit feedback"}
            </button>
          </form>
        ) : (
          <div className="muted">Feedback becomes available after the complaint is resolved.</div>
        )}
      </div>
    </div>
  );
}

function toLocalDateTimeValue(value) {
  if (!value) return "";
  const date = new Date(value);
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60000);
  return local.toISOString().slice(0, 19);
}

function toInstantFromLocalDateTimeValue(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error("Enter a valid deadline date and time.");
  }
  return date.toISOString();
}

function formatLabel(value) {
  return String(value || "")
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");
}

function formatRatingStars(rating) {
  return `${"\u2605".repeat(rating)}${"\u2606".repeat(5 - rating)}`;
}
