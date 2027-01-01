"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { getErrorMessage } from "@/lib/errors";

const ChangePassword = () => {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const close = () => {
    setOpen(false);
    setPassword("");
    setConfirmPassword("");
    setError("");
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSaving(true);
    try {
      // Called from the browser because production builds hide error messages
      // thrown by server actions.
      const { error: updateError } = await createClient().auth.updateUser({
        password,
      });
      if (updateError) throw updateError;
      close();
      setSaved(true);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (!open) {
    return (
      <div className="profile-password">
        {saved && (
          <div className="auth-success" role="status">
            Password changed.
          </div>
        )}
        <button
          type="button"
          className="profile-configure-btn"
          onClick={() => {
            setSaved(false);
            setOpen(true);
          }}
        >
          Change password
        </button>
      </div>
    );
  }

  return (
    <form className="profile-password" onSubmit={handleSubmit}>
      {error && (
        <div className="auth-error" role="alert">
          {error}
        </div>
      )}
      <div className="form-group">
        <label htmlFor="newPassword">New password</label>
        <input
          type="password"
          id="newPassword"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="At least 8 characters"
          autoComplete="new-password"
          minLength={8}
          required
          autoFocus
        />
      </div>
      <div className="form-group">
        <label htmlFor="confirmNewPassword">Confirm new password</label>
        <input
          type="password"
          id="confirmNewPassword"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          autoComplete="new-password"
          required
        />
      </div>
      <button type="submit" className="auth-btn" disabled={saving}>
        {saving ? "Saving..." : "Save password"}
      </button>
      <button
        type="button"
        className="auth-link-btn"
        onClick={close}
        disabled={saving}
      >
        Cancel
      </button>
    </form>
  );
};

export default ChangePassword;
