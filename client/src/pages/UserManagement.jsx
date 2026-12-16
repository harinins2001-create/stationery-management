
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Users,
  Power,
  X,
  Trash2,
} from "lucide-react";
import api from "../services/api";

const emptyForm = {
  name: "",
  email: "",
  password: "",
  role: "department",
  departname: "",
};

export default function UserManagement() {
  const { t } = useTranslation();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");

  const roles = [
    { value: "superAdmin", label: t("userManagement.roles.superAdmin") },
    {
      value: "stationeryAdmin",
      label: t("userManagement.roles.stationeryAdmin"),
    },
    {
      value: "warehouseAdmin",
      label: t("userManagement.roles.warehouseAdmin"),
    },
    {
      value: "receiptingAdmin",
      label: t("userManagement.roles.receiptingAdmin"),
    },
    { value: "department", label: t("userManagement.roles.department") },
  ];

  // GET: Load users from Firestore through the backend.
  const fetchData = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/api/users");
      const userData = response.data?.users || [];

      setUsers(
        Array.isArray(userData)
          ? userData.filter((user) => user.isDeleted !== true)
          : []
      );
    } catch (err) {
      console.error("User management loading error:", err);

      setError(
        err.response?.data?.message ||
          t("userManagement.errors.loadFailed")
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const getUserId = (user) => user.id || user.uid;

  const openCreateForm = () => {
    setEditingUser(null);
    setForm(emptyForm);
    setError("");
    setShowForm(true);
  };

  const openEditForm = (user) => {
    setEditingUser(user);

    setForm({
      name: user.name || "",
      email: user.email || "",
      password: "",
      role: user.role || "department",
      departname: user.departname || "",
    });

    setError("");
    setShowForm(true);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // POST: Create user / PUT: Update user.
  const handleSave = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.name.trim() || !form.email.trim()) {
      setError(t("userManagement.errors.requiredFields"));
      return;
    }

    if (!editingUser && !form.password.trim()) {
      setError(t("userManagement.errors.passwordRequired"));
      return;
    }

    if (!editingUser && form.password.length < 6) {
      setError(t("userManagement.errors.passwordLength"));
      return;
    }

    try {
      setSaving(true);

      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        role: form.role,
        departname: form.departname.trim(),
      };

      if (!editingUser) {
        payload.password = form.password;

        await api.post("/api/users", payload);
      } else {
        const userId = getUserId(editingUser);

        if (!userId) {
          throw new Error("User ID is missing.");
        }

        await api.put(`/api/users/${userId}`, payload);
      }

      setShowForm(false);
      setForm(emptyForm);
      setEditingUser(null);

      await fetchData();
    }  catch (err) {
  console.error("User save error:", err);
  console.error("Backend response:", err.response?.data);
  console.error("HTTP status:", err.response?.status);

  setError(
    err.response?.data?.message ||
      err.message ||
      t("userManagement.errors.saveFailed")
  );
} finally {
  setSaving(false);
}
  };

  // PATCH: Activate or deactivate user.
  const handleStatusChange = async (user) => {
    const userId = getUserId(user);

    if (!userId) {
      alert("Unable to update status: User ID is missing.");
      return;
    }

    const nextStatus = user.isActive === false;

    const confirmed = window.confirm(
      nextStatus
        ? t("userManagement.confirm.activate")
        : t("userManagement.confirm.deactivate")
    );

    if (!confirmed) return;

    try {
      await api.patch(`/api/users/${userId}/status`, {
        isActive: nextStatus,
      });

      await fetchData();
    } catch (err) {
      console.error("User status update error:", err);

      alert(
        err.response?.data?.message ||
          t("userManagement.errors.statusUpdateFailed")
      );
    }
  };

  // DELETE: Soft-delete user in Firestore.
  const deleteUser = async (user) => {
    const userId = getUserId(user);

    if (!userId) {
      alert("Unable to delete user: User ID is missing.");
      console.error("User record has no ID:", user);
      return;
    }

    const confirmed = window.confirm(
      t("userManagement.confirm.delete", {
        name: user.name || user.email || "this user",
      })
    );

    if (!confirmed) return;

    try {
      setDeletingId(userId);
      setError("");

      const response = await api.delete(`/api/users/${userId}`);

      if (response.data?.success) {
        alert(t("userManagement.messages.deleted"));
        await fetchData();
      } else {
        alert(
          response.data?.message ||
            t("userManagement.errors.delete")
        );
      }
    } catch (err) {
      console.error("Error deleting user:", err);

      alert(
        err.response?.data?.message ||
          t("userManagement.errors.delete")
      );
    } finally {
      setDeletingId(null);
    }
  };

  const filteredUsers = users.filter((user) => {
    const searchText = search.toLowerCase();

    return (
      (user.name || "").toLowerCase().includes(searchText) ||
      (user.email || "").toLowerCase().includes(searchText) ||
      (user.role || "").toLowerCase().includes(searchText) ||
      (user.departname || "").toLowerCase().includes(searchText)
    );
  });

  const getRoleName = (role) =>
    roles.find((item) => item.value === role)?.label || role || "—";

  return (
    <div className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div></div>

        <div className="flex gap-2">
          <button
            onClick={fetchData}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 border rounded-lg hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw size={17} />
            {t("userManagement.refresh")}
          </button>

          <button
            onClick={openCreateForm}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            <Plus size={18} />
            {t("userManagement.addUser")}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white border rounded-xl p-5">
          <p className="text-sm text-gray-500">
            {t("userManagement.statistics.totalUsers")}
          </p>
          <p className="text-2xl font-bold mt-2">{users.length}</p>
        </div>

        <div className="bg-white border rounded-xl p-5">
          <p className="text-sm text-gray-500">
            {t("userManagement.statistics.activeUsers")}
          </p>
          <p className="text-2xl font-bold text-green-600 mt-2">
            {users.filter((user) => user.isActive !== false).length}
          </p>
        </div>

        <div className="bg-white border rounded-xl p-5">
          <p className="text-sm text-gray-500">
            {t("userManagement.statistics.inactiveUsers")}
          </p>
          <p className="text-2xl font-bold text-red-600 mt-2">
            {users.filter((user) => user.isActive === false).length}
          </p>
        </div>
      </div>

      <div className="bg-white border rounded-xl">
        <div className="p-4 border-b">
          <div className="relative max-w-md">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("userManagement.searchPlaceholder")}
              className="w-full border rounded-lg pl-10 pr-4 py-2 outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {error && !showForm && (
          <p className="p-4 text-sm text-red-600">{error}</p>
        )}

        {loading ? (
          <div className="p-10 text-center text-gray-500">
            {t("userManagement.loading")}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="text-left p-4">
                    {t("userManagement.table.user")}
                  </th>
                  <th className="text-left p-4">
                    {t("userManagement.table.role")}
                  </th>
                  <th className="text-left p-4">
                    {t("userManagement.table.department")}
                  </th>
                  <th className="text-left p-4">
                    {t("userManagement.table.status")}
                  </th>
                  <th className="text-right p-4">
                    {t("userManagement.table.actions")}
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredUsers.map((user) => {
                  const userId = getUserId(user);

                  return (
                    <tr
                      key={userId}
                      className="border-t hover:bg-gray-50"
                    >
                      <td className="p-4">
                        <p className="font-medium text-gray-800">
                          {user.name || "—"}
                        </p>
                        <p className="text-gray-500">{user.email}</p>
                      </td>

                      <td className="p-4">{getRoleName(user.role)}</td>

                      <td className="p-4">{user.departname || "—"}</td>

                      <td className="p-4">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-medium ${
                            user.isActive === false
                              ? "bg-red-100 text-red-700"
                              : "bg-green-100 text-green-700"
                          }`}
                        >
                          {user.isActive === false
                            ? t("userManagement.status.inactive")
                            : t("userManagement.status.active")}
                        </span>
                      </td>

                      <td className="p-4">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => openEditForm(user)}
                            title={t("userManagement.actions.editUser")}
                            className="p-2 rounded-lg border hover:bg-gray-100"
                          >
                            <Pencil size={16} />
                          </button>

                          <button
                            onClick={() => handleStatusChange(user)}
                            title={
                              user.isActive === false
                                ? t("userManagement.confirm.activate")
                                : t("userManagement.confirm.deactivate")
                            }
                            className={`px-3 py-1 rounded-lg border ${
                              user.isActive === false
                                ? "text-green-700 hover:bg-green-50"
                                : "text-red-700 hover:bg-red-50"
                            }`}
                          >
                            <Power size={17} />
                          </button>

                          <button
                            onClick={() => deleteUser(user)}
                            disabled={deletingId === userId}
                            title={t("userManagement.actions.delete")}
                            className="rounded-lg p-2 text-red-600 hover:bg-red-50 disabled:opacity-50 rounded-lg border"
                          >
                            {deletingId === userId ? (
                              <RefreshCw size={17} className="animate-spin" />
                            ) : (
                              <Trash2 size={17} />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {filteredUsers.length === 0 && (
                  <tr>
                    <td colSpan="5" className="p-10 text-center text-gray-500">
                      <Users size={28} className="mx-auto mb-2 text-gray-400" />
                      {t("userManagement.empty")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b">
              <h2 className="text-lg font-semibold">
                {editingUser
                  ? t("userManagement.form.editTitle")
                  : t("userManagement.form.createTitle")}
              </h2>

              <button
                onClick={() => setShowForm(false)}
                className="p-2 hover:bg-gray-100 rounded-lg"
                aria-label={t("userManagement.form.close")}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4">
              {error && (
                <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                  {error}
                </p>
              )}

              <div>
                <label className="block text-sm font-medium mb-1">
                  {t("userManagement.form.fullName")}
                </label>
                <input
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  required
                  className="w-full border rounded-lg px-3 py-2"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">
                  {t("userManagement.form.email")}
                </label>
                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  required
                  disabled={!!editingUser}
                  className="w-full border rounded-lg px-3 py-2 disabled:bg-gray-100"
                />
              </div>

              {!editingUser && (
                <div>
                  <label className="block text-sm font-medium mb-1">
                    {t("userManagement.form.temporaryPassword")}
                  </label>
                  <input
                    type="password"
                    name="password"
                    value={form.password}
                    onChange={handleChange}
                    required
                    minLength={6}
                    className="w-full border rounded-lg px-3 py-2"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-medium mb-1">
                  {t("userManagement.form.userRole")}
                </label>
                <select
                  name="role"
                  value={form.role}
                  onChange={handleChange}
                  className="w-full border rounded-lg px-3 py-2"
                >
                  {roles.map((role) => (
                    <option key={role.value} value={role.value}>
                      {role.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">
                  {t("userManagement.form.departmentName")}
                </label>
                <input
                  type="text"
                  name="departname"
                  value={form.departname}
                  onChange={handleChange}
                  placeholder={t("userManagement.form.departmentPlaceholder")}
                  className="w-full border rounded-lg px-3 py-2"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setError("");
                  }}
                  className="px-4 py-2 border rounded-lg hover:bg-gray-50"
                >
                  {t("userManagement.form.cancel")}
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60"
                >
                  {saving
                    ? t("userManagement.form.saving")
                    : editingUser
                      ? t("userManagement.form.updateUser")
                      : t("userManagement.form.createUser")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
