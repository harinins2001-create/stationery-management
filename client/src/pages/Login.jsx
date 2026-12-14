
import { useState } from "react";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";
import { useNavigate } from "react-router-dom";
import { LockKeyhole, Mail, Package, Languages } from "lucide-react";
import { useTranslation } from "react-i18next";
import i18n from "../i18n";

export default function Login() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const changeLanguage = (language) => {
    i18n.changeLanguage(language);
    localStorage.setItem("preferredLanguage", language);
    setError("");
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await signInWithEmailAndPassword(auth, email, password);
      navigate("/dashboard");
    } catch (err) {
      console.error(err);
      setError(
        i18n.t("login.invalidCredentials")
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl">

        {/* Language Selector */}
        <div className="flex justify-end mb-6">
          <div className="flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2">
            <Languages size={18} className="text-slate-500" />

            <select
              value={i18n.language.startsWith("zh") ? "zh" : "en"}
              onChange={(e) => changeLanguage(e.target.value)}
              className="bg-transparent text-sm outline-none cursor-pointer"
              aria-label={t("login.language")}
            >
              <option value="en">English</option>
              <option value="zh">简体中文</option>
            </select>
          </div>
        </div>

        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-white">
            <Package size={32} />
          </div>

          <h1 className="text-2xl font-bold text-slate-800">
            {t("app.name")}
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            {t("login.subtitle")}
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              {t("login.email")}
            </label>

            <div className="flex items-center rounded-lg border border-slate-300 px-3">
              <Mail size={18} className="text-slate-400" />

              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("login.emailPlaceholder")}
                className="w-full p-3 outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              {t("login.password")}
            </label>

            <div className="flex items-center rounded-lg border border-slate-300 px-3">
              <LockKeyhole size={18} className="text-slate-400" />

              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("login.passwordPlaceholder")}
                className="w-full p-3 outline-none"
                required
              />
            </div>
          </div>

          {error && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {loading
              ? t("login.loggingIn")
              : t("login.submit")}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-400">
          {t("login.authorizedOnly")}
        </p>
      </div>
    </div>
  );
}
