import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Search, RefreshCw, Pencil, Trash2 } from "lucide-react";
import api from "../services/api";

const formatMoney = (value) =>
  Number(value || 0).toLocaleString("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const getInvoiceId = (invoice) =>
  invoice?.id ||
  invoice?._id ||
  invoice?.invoiceId ||
  invoice?.docId ||
  "";

const getList = (response) => {
  const data = response?.data;

  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.invoices)) return data.invoices;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.data?.invoices)) return data.data.invoices;

  return [];
};

export default function InvoiceHistory() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [invoices, setInvoices] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadInvoices = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/api/invoices");

      const list = getList(response)
        .filter(
          (invoice) =>
            invoice.isDeleted !== true &&
            invoice.deleted !== true
        )
        .map((invoice) => ({
          ...invoice,
          id: getInvoiceId(invoice),
        }));

      setInvoices(list);
    } catch (err) {
      console.error("Failed to load invoices:", err);
      setError(
        err?.response?.data?.message ||
          "Unable to load invoice history."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInvoices();
  }, []);

  const filteredInvoices = invoices.filter((invoice) => {
    const search = searchTerm.trim().toLowerCase();

    if (!search) return true;

    return [
      invoice.invoiceNumber,
      invoice.shopCode,
      invoice.shopName,
      invoice.customerName,
    ]
      .filter(Boolean)
      .some((value) =>
        String(value).toLowerCase().includes(search)
      );
  });

  const handleEdit = (invoice) => {
    const id = getInvoiceId(invoice);

    if (!id) {
      setError("Invoice document ID is missing.");
      return;
    }

    navigate("/invoices", {
      state: { editInvoiceId: id },
    });
  };

  const handleDelete = async (invoice) => {
    const id = getInvoiceId(invoice);

    if (!id) {
      setError("Invoice document ID is missing.");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete invoice ${
        invoice.invoiceNumber || ""
      }?`
    );

    if (!confirmed) return;

    setDeletingId(id);
    setError("");
    setSuccess("");

    try {
      await api.delete(`/api/invoices/${id}`);

      setSuccess("Invoice deleted successfully.");
      await loadInvoices();
    } catch (err) {
      console.error("Invoice delete error:", err);
      setError(
        err?.response?.data?.message ||
          "Unable to delete invoice."
      );
    } finally {
      setDeletingId("");
    }
  };

  return (
    <div className="p-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          
        </div>

        <button
          type="button"
          onClick={loadInvoices}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-50"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-red-100 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="mb-4 rounded-lg bg-green-100 p-3 text-sm text-green-700">
          {success}
        </div>
      )}

      <div className="mb-4 flex max-w-md items-center gap-2 rounded-lg border border-slate-300 bg-white px-3">
        <Search size={18} className="text-slate-400" />
        <input
          type="search"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search invoice number, shop or customer..."
          className="w-full py-3 outline-none"
        />
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[850px] border-collapse text-sm">
          <thead className="bg-slate-100 text-left text-slate-700">
            <tr>
              <th className="p-3">Invoice Number</th>
              <th className="p-3">Invoice Date</th>
              <th className="p-3">Shop</th>
              <th className="p-3">Customer Name</th>
              <th className="p-3">Total Including VAT</th>
              <th className="p-3">Action</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan="6" className="p-6 text-center text-slate-500">
                  Loading invoices...
                </td>
              </tr>
            ) : filteredInvoices.length === 0 ? (
              <tr>
                <td colSpan="6" className="p-6 text-center text-slate-500">
                  No invoices found.
                </td>
              </tr>
            ) : (
              filteredInvoices.map((invoice) => {
                const id = getInvoiceId(invoice);

                return (
                  <tr
                    key={id || invoice.invoiceNumber}
                    className="border-t border-slate-200 hover:bg-slate-50"
                  >
                    <td className="p-3 font-medium">
                      {invoice.invoiceNumber || "-"}
                    </td>

                    <td className="p-3">
                      {invoice.invoiceDate || "-"}
                    </td>

                    <td className="p-3">
                      {invoice.shopCode} - {invoice.shopName}
                    </td>

                    <td className="p-3">
                      {invoice.customerName || "-"}
                    </td>

                    <td className="p-3">
                      Rs. {formatMoney(invoice.grandTotal)}
                    </td>

                    <td className="p-3">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          title="Edit"
                          onClick={() => handleEdit(invoice)}
                          className="rounded-md bg-slate-100 p-2 text-slate-700 hover:bg-slate-200"
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          type="button"
                          title="Delete"
                          disabled={deletingId === id}
                          onClick={() => handleDelete(invoice)}
                          className="rounded-md bg-red-100 p-2 text-red-700 hover:bg-red-200 disabled:opacity-50"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
