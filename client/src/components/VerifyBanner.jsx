import { useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { api } from "../api";
import "./VerifyBanner.css";

// A thin bar for logged-in people who have not confirmed their email yet
export default function VerifyBanner() {
  const { user } = useAuth();
  const [status, setStatus] = useState("idle"); // idle | sending | sent

  if (!user || user.email_verified_at) return null;

  async function resend() {
    setStatus("sending");
    await api("/api/auth/resend-verification", "POST");
    setStatus("sent");
  }

  return (
    <div className="verify-banner" role="status">
      <span>
        {status === "sent"
          ? `We sent a new link to ${user.email}.`
          : `Please confirm your email. We sent a link to ${user.email}.`}
      </span>
      {status !== "sent" && (
        <button type="button" onClick={resend} disabled={status === "sending"}>
          {status === "sending" ? "Sending..." : "Resend"}
        </button>
      )}
    </div>
  );
}