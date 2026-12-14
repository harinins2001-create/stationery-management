import React, { useEffect, useState } from "react";
import {
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Users,
  X,
} from "lucide-react";
import api from "../services/api";

const roles = [
  { value: "superAdmin", label: "Super Admin" },
  { value: "stationeryAdmin", label: "Stationery Admin" },
  { value: "warehouseAdmin", label: "Warehouse Admin" },
  { value: "receiptingAdmin", label: "Receipting Admin" },
  { value: "department", label: "Department User" },
];

const emptyForm = {
  name: "",
  email: "",
  password: "",
  role: "department",
  departname: "",
};

export default function UserManagement() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");

  const fetchData = async () => {
    try {
      setLoading(true);
      setError("");

      const userResponse = await api.get("/api/users");
      const userData = userResponse.data;

      setUsers(
        Array.isArray(userData)
          ? userData
          : userData.users || []
      );
    } catch (err) {
      console.error("User management loading error:", err);
      setError(
        err.response?.data?.message ||
          "Unable to load user information."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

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

  const handleSave = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.name.trim() || !form.email.trim()) {
      setError("Please enter the user's name and email.");
      return;
    }

    if (!editingUser && !form.password.trim()) {
      setError("Please enter a temporary password.");
      return;
    }

    if (!editingUser && form.password.length < 6) {
      setError(
        "The temporary password must contain at least 6 characters."
      );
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
        await api.put(
          `/api/users/${editingUser.id || editingUser.uid}`,
          payload
        );
      }

      setShowForm(false);
      setForm(emptyForm);
      setEditingUser(null);

      await fetchData();
    } catch (err) {
      console.error("User save error:", err);
      setError(
        err.response?.data?.message ||
          "Unable to save the user."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (user) => {
    const userId = user.id || user.uid;
    const nextStatus = user.isActive === false;

    if (
      !window.confirm(
        `${nextStatus ? "Activate" : "Deactivate"} this user account?`
      )
    ) {
      return;
    }

    try {
      await api.patch(`/api/users/${userId}/status`, {
        isActive: nextStatus,
      });

      await fetchData();
    } catch (err) {
      alert(
        err.response?.data?.message ||
          "Unable to update user status."
      );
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
    roles.find((item) => item.value === role)?.label ||
    role ||
    "—";

  return (
    <div className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div></div>

        <div className="flex gap-2">
          <button
            onClick={fetchData}
            className="inline-flex items-center gap-2 px-4 py-2 border rounded-lg hover:bg-gray-50"
          >
            <RefreshCw size={17} />
            Refresh
          </button>

          <button
            onClick={openCreateForm}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            <Plus size={18} />
            Add User
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white border rounded-xl p-5">
          <p className="text-sm text-gray-500">Total Users</p>
          <p className="text-2xl font-bold mt-2">
            {users.length}
          </p>
        </div>

        <div className="bg-white border rounded-xl p-5">
          <p className="text-sm text-gray-500">Active Users</p>
          <p className="text-2xl font-bold text-green-600 mt-2">
            {users.filter((user) => user.isActive !== false).length}
          </p>
        </div>

        <div className="bg-white border rounded-xl p-5">
          <p className="text-sm text-gray-500">Inactive Users</p>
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
              placeholder="Search users..."
              className="w-full border rounded-lg pl-10 pr-4 py-2 outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {error && !showForm && (
          <p className="p-4 text-sm text-red-600">
            {error}
          </p>
        )}

        {loading ? (
          <div className="p-10 text-center text-gray-500">
            Loading users...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="text-left p-4">User</th>
                  <th className="text-left p-4">Role</th>
                  <th className="text-left p-4">Department</th>
                  <th className="text-left p-4">Status</th>
                  <th className="text-right p-4">Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredUsers.map((user) => (
                  <tr
                    key={user.id || user.uid}
                    className="border-t hover:bg-gray-50"
                  >
                    <td className="p-4">
                      <p className="font-medium text-gray-800">
                        {user.name || "—"}
                      </p>
                      <p className="text-gray-500">
                        {user.email}
                      </p>
                    </td>

                    <td className="p-4">
                      {getRoleName(user.role)}
                    </td>

                    <td className="p-4">
                      {user.departname || "—"}
                    </td>

                    <td className="p-4">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-medium ${
                          user.isActive === false
                            ? "bg-red-100 text-red-700"
                            : "bg-green-100 text-green-700"
                        }`}
                      >
                        {user.isActive === false
                          ? "Inactive"
                          : "Active"}
                      </span>
                    </td>

                    <td className="p-4">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => openEditForm(user)}
                          title="Edit user"
                          className="p-2 rounded-lg border hover:bg-gray-100"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          onClick={() => handleStatusChange(user)}
                          className={`px-3 py-1 rounded-lg border ${
                            user.isActive === false
                              ? "text-green-700 hover:bg-green-50"
                              : "text-red-700 hover:bg-red-50"
                          }`}
                        >
                          {user.isActive === false
                            ? "Activate"
                            : "Deactivate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {filteredUsers.length === 0 && (
                  <tr>
                    <td
                      colSpan="5"
                      className="p-10 text-center text-gray-500"
                    >
                      <Users
                        size={28}
                        className="mx-auto mb-2 text-gray-400"
                      />
                      No users found.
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
                {editingUser ? "Edit User" : "Create New User"}
              </h2>

              <button
                onClick={() => setShowForm(false)}
                className="p-2 hover:bg-gray-100 rounded-lg"
              >
                <X size={20} />
              </button>
            </div>

            <form
              onSubmit={handleSave}
              className="p-5 space-y-4"
            >
              {error && (
                <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                  {error}
                </p>
              )}

              <div>
                <label className="block text-sm font-medium mb-1">
                  Full Name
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
                  Email Address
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
                    Temporary Password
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
                  User Role
                </label>

                <select
                  name="role"
                  value={form.role}
                  onChange={handleChange}
                  className="w-full border rounded-lg px-3 py-2"
                >
                  {roles.map((role) => (
                    <option
                      key={role.value}
                      value={role.value}
                    >
                      {role.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">
                  Department Name
                </label>

                <input
                  type="text"
                  name="departname"
                  value={form.departname}
                  onChange={handleChange}
                  placeholder="Enter department name"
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
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60"
                >
                  {saving
                    ? "Saving..."
                    : editingUser
                    ? "Update User"
                    : "Create User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}