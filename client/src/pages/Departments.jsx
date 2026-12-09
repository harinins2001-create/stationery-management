
import { useEffect, useState } from "react";
import api from "../services/api";
import {
  Building2,
  Plus,
  RefreshCw,
  Search,
  X,
  CheckCircle,
  XCircle,
  Loader2,
} from "lucide-react";

export default function Departments() {
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);

  const [formData, setFormData] = useState({
    departmentName: "",
    email: "",
    password: "",
  });

  const fetchDepartments = async () => {
    try {
      setLoading(true);

      const response = await api.get("/api/departments");

      setDepartments(response.data.departments || []);
    } catch (error) {
      console.error("Failed to load departments:", error);

      alert(
        error.response?.data?.message ||
          "Unable to load departments."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDepartments();
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleCreateDepartment = async (e) => {
    e.preventDefault();

    if (
      !formData.departmentName.trim() ||
      !formData.email.trim() ||
      !formData.password
    ) {
      alert("Please complete all required fields.");
      return;
    }

    if (formData.password.length < 8) {
      alert("Password must contain at least 8 characters.");
      return;
    }

    try {
      setSaving(true);

      const response = await api.post("/api/departments", {
        departmentName: formData.departmentName.trim(),
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
      });

      alert(
        response.data.message ||
          "Department created successfully."
      );

      setFormData({
        departmentName: "",
        email: "",
        password: "",
      });

      setShowForm(false);

      await fetchDepartments();
    } catch (error) {
      console.error("Create department error:", error);

      alert(
        error.response?.data?.message ||
          "Failed to create department."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (department) => {
    const action = department.isActive
      ? "deactivate"
      : "activate";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${department.departmentName}?`
    );

    if (!confirmed) return;

    try {
      setUpdatingId(department.id);

      const response = await api.patch(
        `/api/departments/${department.id}/status`,
        {
          isActive: !department.isActive,
        }
      );

      alert(
        response.data.message ||
          "Department status updated successfully."
      );

      await fetchDepartments();
    } catch (error) {
      console.error("Department status error:", error);

      alert(
        error.response?.data?.message ||
          "Failed to update department status."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredDepartments = departments.filter((department) =>
    `${department.departmentName} ${department.email}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const activeCount = departments.filter(
    (department) => department.isActive
  ).length;

  const inactiveCount = departments.length - activeCount;

  return (
    <div className="w-full max-w-[1600px] mx-auto space-y-6 px-5 py-6 sm:px-7 lg:px-10">
      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">
                Total Departments
              </p>
              <h3 className="mt-2 text-2xl font-bold text-slate-800">
                {departments.length}
              </h3>
            </div>

            <div className="rounded-lg bg-blue-100 p-3 text-blue-600">
              <Building2 size={24} />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">
                Active Departments
              </p>
              <h3 className="mt-2 text-2xl font-bold text-green-600">
                {activeCount}
              </h3>
            </div>

            <div className="rounded-lg bg-green-100 p-3 text-green-600">
              <CheckCircle size={24} />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">
                Inactive Departments
              </p>
              <h3 className="mt-2 text-2xl font-bold text-red-600">
                {inactiveCount}
              </h3>
            </div>

            <div className="rounded-lg bg-red-100 p-3 text-red-600">
              <XCircle size={24} />
            </div>
          </div>
        </div>
      </div>

      {/* DEPARTMENT TABLE */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-200 p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <h3 className="text-lg font-bold text-slate-800">
              Department Accounts
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Create and manage shared department login accounts.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={fetchDepartments}
              disabled={loading}
              className="flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>

            <button
              onClick={() => setShowForm(true)}
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Plus size={17} />
              Add Department
            </button>
          </div>
        </div>

        <div className="p-5">
          <div className="relative mb-5 max-w-md">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search department or email..."
              className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2
                size={30}
                className="animate-spin text-blue-600"
              />
            </div>
          ) : filteredDepartments.length === 0 ? (
            <div className="py-12 text-center">
              <Building2
                size={40}
                className="mx-auto mb-3 text-slate-300"
              />

              <p className="font-medium text-slate-600">
                No departments found
              </p>

              <p className="mt-1 text-sm text-slate-400">
                Add a department to get started.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px] text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                    <th className="px-4 py-3">No.</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Login Email</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-center">
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredDepartments.map((department, index) => (
                    <tr
                      key={department.id}
                      className="border-b border-slate-100 hover:bg-slate-50"
                    >
                      <td className="px-4 py-4 text-sm text-slate-500">
                        {index + 1}
                      </td>

                      <td className="px-4 py-4 text-sm font-semibold text-slate-800">
                        {department.departmentName}
                      </td>

                      <td className="px-4 py-4 text-sm text-slate-600">
                        {department.email}
                      </td>

                      <td className="px-4 py-4">
                        {department.isActive ? (
                          <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
                            Active
                          </span>
                        ) : (
                          <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-700">
                            Inactive
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-4 text-center">
                        <button
                          onClick={() =>
                            handleToggleStatus(department)
                          }
                          disabled={updatingId === department.id}
                          className={`rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-50 ${
                            department.isActive
                              ? "bg-red-50 text-red-600 hover:bg-red-100"
                              : "bg-green-50 text-green-700 hover:bg-green-100"
                          }`}
                        >
                          {updatingId === department.id
                            ? "Updating..."
                            : department.isActive
                              ? "Deactivate"
                              : "Activate"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* CREATE DEPARTMENT MODAL */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 p-5">
              <div>
                <h3 className="text-lg font-bold text-slate-800">
                  Add New Department
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  Create a shared department login account.
                </p>
              </div>

              <button
                onClick={() => setShowForm(false)}
                disabled={saving}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <form
              onSubmit={handleCreateDepartment}
              className="space-y-4 p-5"
            >
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Department Name *
                </label>

                <input
                  type="text"
                  name="departmentName"
                  value={formData.departmentName}
                  onChange={handleInputChange}
                  placeholder="e.g. Accounts Department"
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Login Email *
                </label>

                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  placeholder="accounts@yourorganisation.lk"
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Initial Password *
                </label>

                <input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleInputChange}
                  placeholder="Minimum 8 characters"
                  minLength={8}
                  required
                  autoComplete="new-password"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />

                <p className="mt-1 text-xs text-slate-500">
                  Share the login credentials securely with the
                  department.
                </p>
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  disabled={saving}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving && (
                    <Loader2 size={16} className="animate-spin" />
                  )}
                  {saving ? "Creating..." : "Create Department"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
