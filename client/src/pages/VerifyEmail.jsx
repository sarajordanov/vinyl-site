import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import AuthShell from "../components/AuthShell";
import { api } from "../api";

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [state, setState] = useState(token ? "working" : "failed");
  const [message, setMessage] = useState(token ? "" : "This link is not complete.");
  const started = useRef(false); // a link works once, so only ask the server once

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;

    api("/api/auth/verify-email", "POST", { token }).then((result) => {
      if (result.ok) setState("done");
      else {
        setState("failed");
        setMessage(result.data.error ?? "Something went wrong. Please try again.");
      }
    });
  }, [token]);

  return (
    <AuthShell
      eyebrow="Email"
      title={state === "done" ? "Email confirmed." : state === "failed" ? "We could not confirm it." : "Confirming..."}
    >
      {state === "done" && (
        <>
          <p role="status" className="checkout-message">Thank you. Your email address is confirmed.</p>
          {/* A normal link (not the router) reloads the page, so the site learns you are confirmed */}
          <a href="/store" className="btn btn-black">Go to the shop</a>
        </>
      )}
      {state === "failed" && (
        <>
          <p role="alert" className="checkout-message">{message}</p>
          <p className="auth-text">Log in and use "Resend" in the yellow bar to get a new link.</p>
        </>
      )}
    </AuthShell>
  );
}