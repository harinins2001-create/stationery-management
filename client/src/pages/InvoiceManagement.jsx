import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Printer,
  Save,
  Plus,
  Trash2,
  RefreshCw,
  Pencil,
  Search,
  X,
  Download,
} from "lucide-react";
import html2pdf from "html2pdf.js";
import api from "../services/api";
import { useNavigate, useLocation } from "react-router-dom";

const SUPPLIER = {
  tin: "102755227",
  name: "Ceylon International Youth Hostel Tourism Development (Pvt) Ltd",
  address: "No. 01, St. Peters Place, Bambalapitiya, Sri Lanka",
  telephone: "+94 760 670 688 / +94 718 888 074",
};

const VAT_RATE = 0.18;
const today = () => new Date().toISOString().slice(0, 10);

const emptyItem = () => ({
  reference: "",
  description: "",
  quantity: 1,
  unitPrice: "",
});

const emptyForm = () => ({
  shopId: "",
  invoiceDate: today(),
  dateOfSupply: today(),
  placeOfSupply: "Warehouse",
  customerName: "",
  customerTin: "",
  customerVatRegistrationNo: "",
  customerAddress: "",
  customerTelephone: "",
  paymentRef: "",
  purchaseOrderNo: "",
  paymentMode: "Bank Transfer (CEFT)",
  preparedBy: "",
  items: [emptyItem()],
});

const formatMoney = (value) =>
  Number(value || 0).toLocaleString("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

function numberToWords(number) {
  const ones = [
    "Zero",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
  ];

  const tens = [
    "",
    "",
    "Twenty",
    "Thirty",
    "Forty",
    "Fifty",
    "Sixty",
    "Seventy",
    "Eighty",
    "Ninety",
  ];

  const convert = (n) => {
    if (n < 20) return ones[n];

    if (n < 100) {
      return tens[Math.floor(n / 10)] + (n % 10 ? "-" + ones[n % 10] : "");
    }

    if (n < 1000) {
      return (
        ones[Math.floor(n / 100)] +
        " Hundred" +
        (n % 100 ? " " + convert(n % 100) : "")
      );
    }

    if (n < 1000000) {
      return (
        convert(Math.floor(n / 1000)) +
        " Thousand" +
        (n % 1000 ? " " + convert(n % 1000) : "")
      );
    }

    if (n < 1000000000) {
      return (
        convert(Math.floor(n / 1000000)) +
        " Million" +
        (n % 1000000 ? " " + convert(n % 1000000) : "")
      );
    }

    return String(n);
  };

  const whole = Math.floor(Number(number) || 0);
  const cents = Math.round(((Number(number) || 0) - whole) * 100);

  return `Rupees ${convert(whole)}${
    cents > 0 ? ` and ${convert(cents)} Cents` : ""
  } Only`;
}

const getList = (response, key) => {
  const data = response?.data;

  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.[key])) return data[key];
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.data?.[key])) return data.data[key];

  return [];
};

const getInvoiceId = (invoice) =>
  invoice?.id || invoice?._id || invoice?.invoiceId || invoice?.docId || "";

export default function InvoiceManagement() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();

  const [shops, setShops] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");

  const [loadingShops, setLoadingShops] = useState(false);
  const [loadingInvoices, setLoadingInvoices] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [savedInvoice, setSavedInvoice] = useState(null);
  const [editingInvoiceId, setEditingInvoiceId] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const loadShops = async () => {
    setLoadingShops(true);

    try {
      const response = await api.get("/api/customers");

      setShops(
        getList(response, "customers").filter(
          (shop) => shop.isActive !== false && shop.isDeleted !== true,
        ),
      );
    } catch (err) {
      console.error("Failed to load shops:", err);
      setError(t("invoices.errors.loadShops"));
    } finally {
      setLoadingShops(false);
    }
  };

  const loadInvoices = async () => {
    setLoadingInvoices(true);

    try {
      const response = await api.get("/api/invoices");

      const list = getList(response, "invoices")
        .filter(
          (invoice) => invoice.isDeleted !== true && invoice.deleted !== true,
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
          t("invoices.errors.loadInvoices", {
            defaultValue: "Unable to load invoices.",
          }),
      );
    } finally {
      setLoadingInvoices(false);
    }
  };

  useEffect(() => {
    loadShops();
    loadInvoices();
  }, []);

  const selectedShop = useMemo(
    () => shops.find((shop) => shop.id === form.shopId),
    [shops, form.shopId],
  );

  const subtotal = useMemo(
    () =>
      form.items.reduce(
        (sum, item) =>
          sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0),
        0,
      ),
    [form.items],
  );

  const vatAmount = subtotal * VAT_RATE;
  const grandTotal = subtotal + vatAmount;

  const filteredInvoices = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    if (!search) return invoices;

    return invoices.filter((invoice) =>
      [
        invoice.invoiceNumber,
        invoice.shopCode,
        invoice.shopName,
        invoice.customerName,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(search)),
    );
  }, [invoices, searchTerm]);

  const updateField = (field, value) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));

    setSavedInvoice(null);
    setSuccess("");
    setError("");
  };

  const handleShopChange = (shopId) => {
    const shop = shops.find((item) => item.id === shopId);

    setForm((current) => ({
      ...current,
      shopId,
      customerName: shop?.customerName || "",
      customerTin: shop?.tinNumber || "",
      customerVatRegistrationNo: shop?.vatRegistrationNo || "",
      customerAddress: shop?.address || "",
      customerTelephone: shop?.contactNumber || "",
    }));

    setSavedInvoice(null);
    setSuccess("");
    setError("");
  };

  const updateItem = (index, field, value) => {
    setForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    }));

    setSavedInvoice(null);
  };

  const addItem = () => {
    setForm((current) => ({
      ...current,
      items: [...current.items, emptyItem()],
    }));

    setSavedInvoice(null);
  };

  const removeItem = (index) => {
    setForm((current) => ({
      ...current,
      items:
        current.items.length > 1
          ? current.items.filter((_, itemIndex) => itemIndex !== index)
          : [emptyItem()],
    }));

    setSavedInvoice(null);
  };

  const resetInvoiceForm = () => {
    setForm(emptyForm());
    setEditingInvoiceId(null);
    setSavedInvoice(null);
    setError("");
    setSuccess("");
  };

  const validateForm = () => {
    if (!form.shopId) {
      return t("invoices.errors.selectShop");
    }

    if (!form.customerName.trim()) {
      return t("invoices.errors.customerName");
    }

    if (!form.invoiceDate) {
      return t("invoices.errors.invoiceDate");
    }

    if (!form.dateOfSupply) {
      return t("invoices.errors.dateOfSupply");
    }

    if (
      form.items.some(
        (item) =>
          !item.description.trim() ||
          Number(item.quantity) <= 0 ||
          item.unitPrice === "" ||
          Number(item.unitPrice) < 0,
      )
    ) {
      return t("invoices.errors.invalidItems");
    }

    return "";
  };

  const buildInvoiceData = () => ({
    ...form,
    shopCode: selectedShop?.shopCode || "",
    shopName: selectedShop?.shopName || "",
    supplier: SUPPLIER,
    vatRate: VAT_RATE,
    subtotal,
    vatAmount,
    grandTotal,
    amountInWords: numberToWords(grandTotal),

    items: form.items.map((item) => ({
      ...item,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice),
      lineTotal: Number(item.quantity) * Number(item.unitPrice),
    })),

    additionalInformation: {
      shop: `${selectedShop?.shopCode || ""} - ${selectedShop?.shopName || ""}`,
      customerVatRegistrationNo: form.customerVatRegistrationNo,
      paymentRef: form.paymentRef,
      purchaseOrderNo: form.purchaseOrderNo,
    },
  });

  const handleSave = async () => {
    const validationError = validateForm();

    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const invoiceData = buildInvoiceData();
      const currentEditingId = editingInvoiceId;

      let response;

      if (currentEditingId) {
        response = await api.put(
          `/api/invoices/${currentEditingId}`,
          invoiceData,
        );
      } else {
        response = await api.post("/api/invoices", invoiceData);
      }

      const returnedInvoice = response?.data?.invoice || response?.data;

      const invoiceForPreview = {
        ...invoiceData,
        ...(returnedInvoice || {}),
        id: currentEditingId || getInvoiceId(returnedInvoice),
        invoiceNumber:
          returnedInvoice?.invoiceNumber ||
          invoices.find((item) => getInvoiceId(item) === currentEditingId)
            ?.invoiceNumber ||
          returnedInvoice?.invoiceNo ||
          "",
        supplier: invoiceData.supplier,
        items: invoiceData.items,
        additionalInformation: invoiceData.additionalInformation,
      };

      setSavedInvoice(invoiceForPreview);

      await loadInvoices();

      setForm(emptyForm());
      setEditingInvoiceId(null);

      setSuccess(
        currentEditingId
          ? t("invoices.messages.updated", {
              defaultValue: "Invoice updated successfully.",
            })
          : t("invoices.messages.saved"),
      );
    } catch (err) {
      console.error("Invoice save error:", err);

      setError(err?.response?.data?.message || t("invoices.errors.save"));
    } finally {
      setSaving(false);
    }
  };

  const loadInvoiceIntoForm = (invoice) => {
    const shopId =
      invoice.shopId ||
      shops.find(
        (shop) =>
          shop.shopCode === invoice.shopCode ||
          shop.shopName === invoice.shopName,
      )?.id ||
      "";

    const additional = invoice.additionalInformation || {};

    setForm({
      shopId,
      invoiceDate: invoice.invoiceDate || today(),
      dateOfSupply: invoice.dateOfSupply || today(),
      placeOfSupply: invoice.placeOfSupply || "Warehouse",
      customerName: invoice.customerName || "",
      customerTin: invoice.customerTin || "",
      customerVatRegistrationNo:
        invoice.customerVatRegistrationNo ||
        additional.customerVatRegistrationNo ||
        "",
      customerAddress: invoice.customerAddress || "",
      customerTelephone: invoice.customerTelephone || "",
      paymentRef: invoice.paymentRef || additional.paymentRef || "",
      purchaseOrderNo:
        invoice.purchaseOrderNo || additional.purchaseOrderNo || "",
      paymentMode: invoice.paymentMode || "Bank Transfer (CEFT)",
      preparedBy: invoice.preparedBy || "",
      items:
        Array.isArray(invoice.items) && invoice.items.length
          ? invoice.items.map((item) => ({
              reference: item.reference || "",
              description: item.description || "",
              quantity: item.quantity ?? 1,
              unitPrice: item.unitPrice ?? "",
            }))
          : [emptyItem()],
    });

    setEditingInvoiceId(getInvoiceId(invoice));
    setSavedInvoice(null);
    setError("");
    setSuccess("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleEdit = async (invoice) => {
    const id = getInvoiceId(invoice);

    if (!id) {
      setError(
        "This invoice has no document ID. Check the invoice API response.",
      );
      return;
    }

    try {
      const response = await api.get(`/api/invoices/${id}`);
      const fullInvoice = response?.data?.invoice || response?.data;

      loadInvoiceIntoForm({
        ...fullInvoice,
        id,
        invoiceNumber: fullInvoice?.invoiceNumber || invoice.invoiceNumber,
      });
    } catch (err) {
      console.error("Failed to retrieve invoice:", err);
      setError(err?.response?.data?.message || "Unable to open this invoice.");
    }
  };

  const handleView = (invoice) => {
    setSavedInvoice({
      ...invoice,
      supplier: invoice.supplier || SUPPLIER,
    });

    setEditingInvoiceId(null);
    setSuccess("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (invoice) => {
    const id = getInvoiceId(invoice);

    if (!id) {
      setError("Invoice document ID is missing.");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete invoice ${invoice.invoiceNumber || ""}?`,
    );

    if (!confirmed) return;

    setDeletingId(id);
    setError("");
    setSuccess("");

    try {
      await api.delete(`/api/invoices/${id}`);

      if (editingInvoiceId === id) {
        resetInvoiceForm();
      }

      if (savedInvoice && getInvoiceId(savedInvoice) === id) {
        setSavedInvoice(null);
      }

      await loadInvoices();

      setSuccess(
        t("invoices.messages.deleted", {
          defaultValue: "Invoice deleted successfully.",
        }),
      );
    } catch (err) {
      console.error("Invoice delete error:", err);
      setError(err?.response?.data?.message || "Unable to delete invoice.");
    } finally {
      setDeletingId("");
    }
  };

  // PRINT ORIGINAL AND DUPLICATE
  const handlePrint = () => {
    if (!savedInvoice) {
      setError(t("invoices.errors.saveBeforePrint"));
      return;
    }

    const original = document.getElementById("invoice-print-area");

    if (!original) return;

    document
      .querySelectorAll(".invoice-print-copy")
      .forEach((element) => element.remove());

    const duplicate = original.cloneNode(true);
    duplicate.removeAttribute("id");
    duplicate.classList.add("invoice-print-copy");

    const duplicateLabel = duplicate.querySelector(".invoice-preview-header");

    if (duplicateLabel) {
      duplicateLabel.textContent = t("invoices.duplicate");
    }

    original.parentNode.insertBefore(duplicate, original.nextSibling);

    const cleanup = () => {
      duplicate.remove();
      window.removeEventListener("afterprint", cleanup);
    };

    window.addEventListener("afterprint", cleanup);
    window.print();
    setTimeout(cleanup, 60000);
  };

  // DOWNLOAD PDF WITH INVOICE NUMBER AS FILENAME
  const handleDownloadPdf = async () => {
    if (!savedInvoice) {
      setError(
        t("invoices.errors.saveBeforeDownload", {
          defaultValue: "Please save or select an invoice before downloading.",
        }),
      );
      return;
    }

    const invoiceElement = document.getElementById("invoice-print-area");

    if (!invoiceElement) {
      setError("Invoice preview not found.");
      return;
    }

    const number = savedInvoice.invoiceNumber || savedInvoice.invoiceNo;

    if (!number) {
      setError(
        t("invoices.errors.missingInvoiceNumber", {
          defaultValue: "Invoice number is missing.",
        }),
      );
      return;
    }

    // Remove characters that are not safe in filenames.
    const safeFilename = String(number).replace(/[\\/:*?"<>|]/g, "-");

    setError("");
    setSuccess("");

    try {
      const options = {
        margin: [8, 8, 8, 8],
        filename: `${safeFilename}.pdf`,
        image: {
          type: "jpeg",
          quality: 0.98,
        },
        html2canvas: {
          scale: 2,
          useCORS: true,
          backgroundColor: "#ffffff",
          logging: false,
        },
        jsPDF: {
          unit: "mm",
          format: "a4",
          orientation: "portrait",
        },
        pagebreak: {
          mode: ["css", "legacy"],
        },
      };

      await html2pdf().set(options).from(invoiceElement).save();

      setSuccess(
        t("invoices.messages.pdfDownloaded", {
          defaultValue: "PDF downloaded successfully.",
        }),
      );
    } catch (err) {
      console.error("PDF download error:", err);

      setError(
        t("invoices.errors.downloadPdf", {
          defaultValue: "Failed to download PDF.",
        }),
      );
    }
  };

  const invoiceNumber = editingInvoiceId
    ? invoices.find((item) => getInvoiceId(item) === editingInvoiceId)
        ?.invoiceNumber || t("invoices.notSaved")
    : savedInvoice?.invoiceNumber || t("invoices.notSaved");

  const preview = savedInvoice || {
    ...form,
    invoiceNumber: form.invoiceNumber || invoiceNumber,
    shopCode: selectedShop?.shopCode || "",
    shopName: selectedShop?.shopName || "",
    supplier: SUPPLIER,
    subtotal,
    vatAmount,
    grandTotal,
    amountInWords: numberToWords(grandTotal),
  };

  const previewSupplier = preview.supplier || SUPPLIER;

  const previewItems = Array.isArray(preview.items) ? preview.items : [];

  const previewAdditional = preview.additionalInformation || {};

  const previewShop = `${preview.shopCode || ""} - ${preview.shopName || ""}`;

  return (
    <div className="invoice-page">
      <style>{`
        .invoice-page {
          padding:24px;
          color:#222;
        }

        .invoice-page * {
          box-sizing:border-box;
        }

        .invoice-toolbar {
          display:flex;
          justify-content:space-between;
          align-items:center;
          gap:12px;
          flex-wrap:wrap;
          margin-bottom:20px;
        }

        .invoice-toolbar h1 {
          margin:0;
          font-size:24px;
        }

        .invoice-actions {
          display:flex;
          gap:10px;
          flex-wrap:wrap;
        }

        .invoice-btn {
          border:0;
          border-radius:6px;
          padding:10px 15px;
          display:inline-flex;
          align-items:center;
          gap:7px;
          cursor:pointer;
          font-weight:600;
        }

        .invoice-btn:disabled {
          opacity:.6;
          cursor:not-allowed;
        }

        .invoice-btn-primary {
          background:#1d4ed8;
          color:white;
        }

        .invoice-btn-secondary {
          background:#e5e7eb;
          color:#111827;
        }

        .invoice-btn-danger {
          background:#fee2e2;
          color:#991b1b;
        }

        .invoice-form {
          display:grid;
          grid-template-columns:repeat(2,minmax(0,1fr));
          gap:16px;
          margin-bottom:22px;
        }

        .invoice-field {
          display:flex;
          flex-direction:column;
          gap:6px;
        }

        .invoice-field label {
          font-weight:600;
          font-size:13px;
        }

        .invoice-field input,
        .invoice-field select,
        .invoice-field textarea {
          width:100%;
          padding:9px 10px;
          border:1px solid #cbd5e1;
          border-radius:5px;
          font:inherit;
          background:white;
        }

        .invoice-field textarea {
          min-height:65px;
          resize:vertical;
        }

        .invoice-section-title {
          font-size:17px;
          margin:22px 0 12px;
          padding-bottom:7px;
          border-bottom:1px solid #d1d5db;
        }

        .invoice-table-wrap {
          overflow-x:auto;
        }

        .invoice-items-table,
        .invoice-history-table {
          width:100%;
          border-collapse:collapse;
          margin-bottom:12px;
        }

        .invoice-items-table th,
        .invoice-items-table td,
        .invoice-history-table th,
        .invoice-history-table td {
          border:1px solid #9ca3af;
          padding:8px;
          text-align:left;
          vertical-align:middle;
        }

        .invoice-items-table th,
        .invoice-history-table th {
          background:#f3f4f6;
          font-size:13px;
        }

        .invoice-items-table input {
          width:100%;
          min-width:75px;
          padding:7px;
          border:1px solid #cbd5e1;
          border-radius:4px;
        }

        .invoice-alert {
          padding:10px 12px;
          margin-bottom:15px;
          border-radius:5px;
        }

        .invoice-error {
          color:#991b1b;
          background:#fee2e2;
        }

        .invoice-success {
          color:#166534;
          background:#dcfce7;
        }

        .invoice-search {
          max-width:360px;
          margin-bottom:14px;
        }

        .invoice-search input {
          width:100%;
          padding:10px;
          border:1px solid #cbd5e1;
          border-radius:5px;
        }

        .invoice-row-actions {
          display:flex;
          gap:6px;
          flex-wrap:wrap;
        }

        .invoice-row-actions .invoice-btn {
          padding:7px 9px;
        }

        .invoice-preview {
          background:white;
          padding:28px;
          margin-top:28px;
          border:1px solid #d1d5db;
        }

        .invoice-preview-header {
          text-align:right;
          font-size:11px;
          font-weight:bold;
        }

        .invoice-preview-title {
          border:2px solid #222;
          text-align:center;
          padding:7px;
          margin:8px auto 14px;
          width:70%;
          font-size:20px;
          font-weight:bold;
        }

        .invoice-preview table {
          width:100%;
          border-collapse:collapse;
          margin-bottom:12px;
          font-size:12px;
        }

        .invoice-preview td,
        .invoice-preview th {
          border:1px solid #777;
          padding:6px;
          vertical-align:middle;
        }

        .invoice-preview .no-border td {
          border:0;
        }

        .invoice-preview .preview-additional {
          padding:9px;
        }

        .invoice-preview .preview-right {
          text-align:right;
        }

        .invoice-preview .preview-prepared {
          padding-top:24px;
        }

        @media(max-width:700px) {
          .invoice-page {
            padding:12px;
          }

          .invoice-form {
            grid-template-columns:1fr;
          }

          .invoice-preview {
            padding:12px;
            overflow-x:auto;
          }

          .invoice-preview table {
            min-width:600px;
          }
        }

        @media print {
          body * {
            visibility:hidden !important;
          }

          #invoice-print-area,
          #invoice-print-area *,
          .invoice-print-copy,
          .invoice-print-copy * {
            visibility:visible !important;
          }

          #invoice-print-area,
          .invoice-print-copy {
            position:relative;
            display:block;
            width:100%;
            margin:0;
            padding:5mm;
            border:none;
            background:white;
          }

          .invoice-print-copy {
            break-before:page;
            page-break-before:always;
          }

          .invoice-page {
            padding:0;
          }

          .invoice-no-print {
            display:none !important;
          }

          @page {
            size:A4;
            margin:10mm;
          }
        }
      `}</style>

      {/* TOOLBAR */}
      <div className="invoice-toolbar invoice-no-print">
        <h1>{t("invoices.title")}</h1>

        <div className="invoice-actions">
          <button
            type="button"
            className="invoice-btn invoice-btn-secondary"
            onClick={() => navigate("/invoice-history")}
          >
            <Search size={16} />
            {t("invoices.historyTitle", {
              defaultValue: "Invoice History",
            })}
          </button>
          <button
            className="invoice-btn invoice-btn-secondary"
            onClick={loadShops}
            disabled={loadingShops}
            type="button"
          >
            <RefreshCw size={16} />
            {t("invoices.refreshShops")}
          </button>

          <button
            className="invoice-btn invoice-btn-secondary"
            onClick={loadInvoices}
            disabled={loadingInvoices}
            type="button"
          >
            <RefreshCw size={16} />
            {t("invoices.refreshInvoices", {
              defaultValue: "Refresh invoices",
            })}
          </button>

          <button
            className="invoice-btn invoice-btn-primary"
            onClick={handleSave}
            disabled={saving}
            type="button"
          >
            <Save size={16} />
            {saving
              ? t("invoices.saving")
              : editingInvoiceId
                ? t("invoices.update", {
                    defaultValue: "Update Invoice",
                  })
                : t("invoices.save")}
          </button>

          <button
            className="invoice-btn invoice-btn-secondary"
            onClick={handlePrint}
            disabled={!savedInvoice}
            type="button"
          >
            <Printer size={16} />
            {t("invoices.printPdf")}
          </button>

          {/* DOWNLOAD PDF BUTTON */}
          <button
            className="invoice-btn invoice-btn-primary"
            onClick={handleDownloadPdf}
            disabled={!savedInvoice}
            type="button"
          >
            <Download size={16} />
            {t("invoices.downloadPdf", {
              defaultValue: "Download PDF",
            })}
          </button>

          {(editingInvoiceId || savedInvoice) && (
            <button
              className="invoice-btn invoice-btn-secondary"
              onClick={resetInvoiceForm}
              type="button"
            >
              <X size={16} />
              {t("invoices.newInvoice", {
                defaultValue: "New Invoice",
              })}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="invoice-alert invoice-error invoice-no-print">
          {error}
        </div>
      )}

      {success && (
        <div className="invoice-alert invoice-success invoice-no-print">
          {success}
        </div>
      )}

      {/* INVOICE FORM */}
      <div className="invoice-no-print">
        <h2 className="invoice-section-title">
          {editingInvoiceId
            ? t("invoices.editInvoice", {
                defaultValue: "Edit Invoice",
              })
            : t("invoices.invoiceDetails")}
        </h2>

        <div className="invoice-form">
          <div className="invoice-field">
            <label>{t("invoices.shop")}</label>

            <select
              value={form.shopId}
              onChange={(e) => handleShopChange(e.target.value)}
              disabled={loadingShops}
            >
              <option value="">
                {loadingShops
                  ? t("invoices.loadingShops")
                  : t("invoices.selectShop")}
              </option>

              {shops.map((shop) => (
                <option key={shop.id} value={shop.id}>
                  {shop.shopCode} - {shop.shopName}
                </option>
              ))}
            </select>
          </div>

          <div className="invoice-field">
            <label>{t("invoices.invoiceNumber")}</label>
            <input
              value={
                editingInvoiceId
                  ? invoices.find(
                      (item) => getInvoiceId(item) === editingInvoiceId,
                    )?.invoiceNumber || ""
                  : invoiceNumber
              }
              readOnly
            />
          </div>

          <div className="invoice-field">
            <label>{t("invoices.invoiceDate")}</label>
            <input
              type="date"
              value={form.invoiceDate}
              onChange={(e) => updateField("invoiceDate", e.target.value)}
            />
          </div>

          <div className="invoice-field">
            <label>{t("invoices.dateOfSupply")}</label>
            <input
              type="date"
              value={form.dateOfSupply}
              onChange={(e) => updateField("dateOfSupply", e.target.value)}
            />
          </div>

          <div className="invoice-field">
            <label>{t("invoices.placeOfSupply")}</label>
            <input
              value={form.placeOfSupply}
              onChange={(e) => updateField("placeOfSupply", e.target.value)}
            />
          </div>

          <div className="invoice-field">
            <label>{t("invoices.customerName")}</label>
            <input
              value={form.customerName}
              onChange={(e) => updateField("customerName", e.target.value)}
              readOnly={Boolean(selectedShop)}
            />
          </div>

          <div className="invoice-field">
            <label>{t("invoices.customerTin")}</label>
            <input value={form.customerTin} readOnly />
          </div>

          <div className="invoice-field">
            <label>{t("invoices.customerVatRegistrationNo")}</label>
            <input value={form.customerVatRegistrationNo} readOnly />
          </div>

          <div className="invoice-field">
            <label>{t("invoices.customerTelephone")}</label>
            <input value={form.customerTelephone} readOnly />
          </div>

          <div className="invoice-field">
            <label>{t("invoices.customerAddress")}</label>
            <textarea value={form.customerAddress} readOnly />
          </div>

          <div className="invoice-field">
            <label>{t("invoices.paymentRef")}</label>
            <input
              value={form.paymentRef}
              onChange={(e) => updateField("paymentRef", e.target.value)}
              placeholder={t("invoices.paymentRefPlaceholder")}
            />
          </div>

          <div className="invoice-field">
            <label>{t("invoices.purchaseOrderNo")}</label>
            <input
              value={form.purchaseOrderNo}
              onChange={(e) => updateField("purchaseOrderNo", e.target.value)}
            />
          </div>

          <div className="invoice-field">
            <label>{t("invoices.paymentMode")}</label>
            <select
              value={form.paymentMode}
              onChange={(e) => updateField("paymentMode", e.target.value)}
            >
              <option value="Bank Transfer (CEFT)">
                {t("invoices.bankTransfer")}
              </option>
              <option value="Cash">{t("invoices.cash")}</option>
              <option value="Cheque">{t("invoices.cheque")}</option>
              <option value="Other">{t("invoices.other")}</option>
            </select>
          </div>

          <div className="invoice-field">
            <label>{t("invoices.preparedBy")}</label>
            <input
              value={form.preparedBy}
              onChange={(e) => updateField("preparedBy", e.target.value)}
            />
          </div>
        </div>

        {/* ITEMS */}
        <h2 className="invoice-section-title">{t("invoices.items")}</h2>

        <div className="invoice-table-wrap">
          <table className="invoice-items-table">
            <thead>
              <tr>
                <th>{t("invoices.reference")}</th>
                <th>{t("invoices.description")}</th>
                <th>{t("invoices.quantity")}</th>
                <th>{t("invoices.unitPrice")}</th>
                <th>{t("invoices.lineTotal")}</th>
                <th>{t("invoices.action")}</th>
              </tr>
            </thead>

            <tbody>
              {form.items.map((item, index) => {
                const lineTotal =
                  (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);

                return (
                  <tr key={index}>
                    <td>
                      <input
                        value={item.reference}
                        onChange={(e) =>
                          updateItem(index, "reference", e.target.value)
                        }
                      />
                    </td>

                    <td>
                      <input
                        value={item.description}
                        onChange={(e) =>
                          updateItem(index, "description", e.target.value)
                        }
                      />
                    </td>

                    <td>
                      <input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e) =>
                          updateItem(index, "quantity", e.target.value)
                        }
                      />
                    </td>

                    <td>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.unitPrice}
                        onChange={(e) =>
                          updateItem(index, "unitPrice", e.target.value)
                        }
                      />
                    </td>

                    <td>{formatMoney(lineTotal)}</td>

                    <td>
                      <button
                        type="button"
                        className="invoice-btn invoice-btn-secondary"
                        onClick={() => removeItem(index)}
                        aria-label={t("invoices.removeItem")}
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <button
          type="button"
          className="invoice-btn invoice-btn-secondary"
          onClick={addItem}
        >
          <Plus size={16} />
          {t("invoices.addItem")}
        </button>
      </div>

      {/* INVOICE PREVIEW - USED FOR PDF DOWNLOAD */}
      <div className="invoice-preview" id="invoice-print-area">
        <div className="invoice-preview-header">{t("invoices.original")}</div>

        <div className="invoice-preview-title">{t("invoices.taxInvoice")}</div>

        <table>
          <tbody>
            <tr>
              <td>
                <strong>{t("invoices.invoiceDate")}:</strong>{" "}
                {preview.invoiceDate}
              </td>
              <td>
                <strong>{t("invoices.invoiceNumber")}:</strong>{" "}
                {preview.invoiceNumber || t("invoices.notSaved")}
              </td>
            </tr>
          </tbody>
        </table>

        <table>
          <tbody>
            <tr>
              <td style={{ width: "50%" }}>
                <strong>{t("invoices.supplierTin")}:</strong>{" "}
                {previewSupplier.tin}
                <br />
                <br />
                <strong>{t("invoices.supplierName")}:</strong>{" "}
                {previewSupplier.name}
                <br />
                <br />
                <strong>{t("invoices.address")}:</strong>{" "}
                {previewSupplier.address}
                <br />
                <br />
                <strong>{t("invoices.telephone")}:</strong>{" "}
                {previewSupplier.telephone}
              </td>

              <td>
                <strong>{t("invoices.customerTin")}:</strong>{" "}
                {preview.customerTin}
                <br />
                <br />
                <strong>{t("invoices.customerName")}:</strong>{" "}
                {preview.customerName}
                <br />
                <br />
                <strong>{t("invoices.address")}:</strong>{" "}
                {preview.customerAddress}
                <br />
                <br />
                <strong>{t("invoices.telephone")}:</strong>{" "}
                {preview.customerTelephone}
              </td>
            </tr>
          </tbody>
        </table>

        <table>
          <tbody>
            <tr>
              <td>
                <strong>{t("invoices.dateOfSupply")}:</strong>{" "}
                {preview.dateOfSupply}
              </td>

              <td>
                <strong>{t("invoices.placeOfSupply")}:</strong>{" "}
                {preview.placeOfSupply}
              </td>
            </tr>
          </tbody>
        </table>

        <table>
          <tbody>
            <tr>
              <td className="preview-additional">
                <strong>{t("invoices.additionalInformation")}</strong>
                <br />
                <br />
                {t("invoices.shop")}: {previewAdditional.shop || previewShop}
                {" | "}
                {t("invoices.customerVatRegistrationNo")}:{" "}
                {previewAdditional.customerVatRegistrationNo ||
                  preview.customerVatRegistrationNo}
                {" | "}
                {t("invoices.paymentRef")}:{" "}
                {previewAdditional.paymentRef || preview.paymentRef}
                {previewAdditional.purchaseOrderNo || preview.purchaseOrderNo
                  ? ` - PO ${
                      previewAdditional.purchaseOrderNo ||
                      preview.purchaseOrderNo
                    }`
                  : ""}
              </td>
            </tr>
          </tbody>
        </table>

        <table>
          <thead>
            <tr>
              <th>{t("invoices.reference")}</th>
              <th>{t("invoices.description")}</th>
              <th>{t("invoices.quantity")}</th>
              <th>{t("invoices.unitPrice")} (Rs.)</th>
              <th>{t("invoices.valueExclVat")} (Rs.)</th>
            </tr>
          </thead>

          <tbody>
            {previewItems.map((item, index) => (
              <tr key={index}>
                <td>{item.reference}</td>
                <td>{item.description}</td>
                <td className="preview-right">{item.quantity}</td>
                <td className="preview-right">{formatMoney(item.unitPrice)}</td>
                <td className="preview-right">
                  {formatMoney(
                    item.lineTotal ??
                      Number(item.quantity) * Number(item.unitPrice),
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <table>
          <tbody>
            <tr>
              <td>
                <strong>{t("invoices.totalValueOfSupply")}</strong>
              </td>
              <td className="preview-right">{formatMoney(preview.subtotal)}</td>
            </tr>

            <tr>
              <td>
                <strong>{t("invoices.vatAmount")} (18%)</strong>
              </td>
              <td className="preview-right">
                {formatMoney(preview.vatAmount)}
              </td>
            </tr>

            <tr>
              <td>
                <strong>{t("invoices.totalIncludingVat")}</strong>
              </td>
              <td className="preview-right">
                <strong>{formatMoney(preview.grandTotal)}</strong>
              </td>
            </tr>
          </tbody>
        </table>

        <table>
          <tbody>
            <tr>
              <td>
                <strong>{t("invoices.totalAmountInWords")}:</strong>
              </td>
              <td>
                {preview.amountInWords || numberToWords(preview.grandTotal)}
              </td>
            </tr>

            <tr>
              <td>
                <strong>{t("invoices.paymentMode")}:</strong>
              </td>
              <td>{preview.paymentMode}</td>
            </tr>
          </tbody>
        </table>

        <table className="no-border">
          <tbody>
            <tr>
              <td className="preview-prepared">
                <strong>{t("invoices.preparedBy")}:</strong>{" "}
                {preview.preparedBy}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
