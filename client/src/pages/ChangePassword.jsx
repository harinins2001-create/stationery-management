
import React, { useState } from "react";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from "firebase/auth";
import { auth } from "../firebase";
import { Lock, Eye, EyeOff, CheckCircle, AlertCircle } from "lucide-react";

export default function ChangePassword() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");
    setError("");

    const user = auth.currentUser;

    if (!user || !user.email) {
      setError("Please log in again before changing your password.");
      return;
    }

    if (newPassword.length < 6) {
      setError("Your new password must contain at least 6 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("The new passwords do not match.");
      return;
    }

    if (currentPassword === newPassword) {
      setError("Your new password must be different from your current password.");
      return;
    }

    try {
      setLoading(true);

      const credential = EmailAuthProvider.credential(
        user.email,
        currentPassword
      );

      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, newPassword);

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setMessage("Your password has been changed successfully.");
    } catch (err) {
      console.error("Password change error:", err);

      if (err.code === "auth/wrong-password" ||
          err.code === "auth/invalid-credential") {
        setError("Your current password is incorrect.");
      } else if (err.code === "auth/weak-password") {
        setError("Please choose a stronger password.");
      } else if (err.code === "auth/requires-recent-login") {
        setError("Please log out and log in again, then change your password.");
      } else {
        setError(err.message || "Failed to change password.");
      }
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = {
    width: "100%",
    padding: "12px",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    fontSize: "14px",
    boxSizing: "border-box",
  };

  return (
    <div style={{ maxWidth: "600px", margin: "0 auto", padding: "24px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "24px" }}>
        <Lock size={26} />
        <div>
          <h2 style={{ margin: 0, fontSize: "24px" }}>Update your account password.</h2>
          
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        style={{
          background: "#fff",
          padding: "24px",
          borderRadius: "12px",
          border: "1px solid #e5e7eb",
        }}
      >
        <div style={{ marginBottom: "18px" }}>
          <label>Current Password</label>
          <input
            type={showPasswords ? "text" : "password"}
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
            autoComplete="current-password"
            style={inputStyle}
          />
        </div>

        <div style={{ marginBottom: "18px" }}>
          <label>New Password</label>
          <input
            type={showPasswords ? "text" : "password"}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            minLength={6}
            autoComplete="new-password"
            style={inputStyle}
          />
        </div>

        <div style={{ marginBottom: "18px" }}>
          <label>Confirm New Password</label>
          <input
            type={showPasswords ? "text" : "password"}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            minLength={6}
            autoComplete="new-password"
            style={inputStyle}
          />
        </div>

        <button
          type="button"
          onClick={() => setShowPasswords(!showPasswords)}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            border: "none",
            background: "none",
            cursor: "pointer",
            marginBottom: "20px",
            color: "#4b5563",
          }}
        >
          {showPasswords ? <EyeOff size={17} /> : <Eye size={17} />}
          {showPasswords ? "Hide passwords" : "Show passwords"}
        </button>

        {error && (
          <div style={{ color: "#b91c1c", marginBottom: "16px" }}>
            <AlertCircle size={16} style={{ verticalAlign: "middle", marginRight: "6px" }} />
            {error}
          </div>
        )}

        {message && (
          <div style={{ color: "#15803d", marginBottom: "16px" }}>
            <CheckCircle size={16} style={{ verticalAlign: "middle", marginRight: "6px" }} />
            {message}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          style={{
            width: "100%",
            padding: "12px",
            border: "none",
            borderRadius: "8px",
            background: loading ? "#9ca3af" : "#2563eb",
            color: "#fff",
            fontWeight: "600",
            cursor: loading ? "not-allowed" : "pointer",
          }}
        >
          {loading ? "Updating..." : "Change Password"}
        </button>
      </form>
    </div>
  );
}
