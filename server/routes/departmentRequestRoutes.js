
import express from "express";
import { db } from "../firebaseAdmin.js";
import {
  verifyToken,
  requireAdmin,
} from "../middleware/authMiddleware.js";

const router = express.Router();

// Allow Department Users and Warehouse Admins to submit
// and view their own stationery requests.
const requireRequestAccess = (req, res, next) => {
  console.log("Request access check:", {
    uid: req.user?.uid,
    email: req.user?.email,
    role: req.user?.role,
  });

  const allowedRoles = [
  "admin",
  "superAdmin",
  "stationeryAdmin",
  "warehouseAdmin",
  "receiptingAdmin",
  "department",
];

  if (!req.user || !allowedRoles.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: "Request access permission required.",
    });
  }

  next();
};

router.use(verifyToken);

// GET: Retrieve all department requests (administrator only)
router.get("/", requireAdmin, async (req, res) => {
  try {
    const snapshot = await db
      .collection("departmentRequests")
      .get();

    const requests = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    requests.sort((a, b) => {
      const dateA = a.submittedAt?.toMillis
        ? a.submittedAt.toMillis()
        : new Date(a.submittedAt || 0).getTime();

      const dateB = b.submittedAt?.toMillis
        ? b.submittedAt.toMillis()
        : new Date(b.submittedAt || 0).getTime();

      return dateB - dateA;
    });

    return res.status(200).json({
      success: true,
      count: requests.length,
      requests,
    });
  } catch (error) {
    console.error("Get all department requests error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve department requests",
    });
  }
});

// PATCH: Approve or reject a department request (administrator only)
router.patch("/:id/review", requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const {
      status,
      items,
      adminComment = "",
    } = req.body;

    if (!["Approved", "Rejected"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be Approved or Rejected",
      });
    }

    if (
      typeof adminComment !== "string" ||
      adminComment.length > 1000
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Administrator comment must be 1000 characters or fewer",
      });
    }

    const requestRef = db
      .collection("departmentRequests")
      .doc(id);

    const updatedRequest = await db.runTransaction(async (transaction) => {
      const requestDoc = await transaction.get(requestRef);

      if (!requestDoc.exists) {
        const error = new Error("Department request not found");
        error.statusCode = 404;
        throw error;
      }

      const requestData = requestDoc.data();

      if (requestData.status !== "Pending") {
        const error = new Error(
          "Only pending requests can be reviewed"
        );
        error.statusCode = 409;
        throw error;
      }

      if (
        !Array.isArray(requestData.items) ||
        requestData.items.length === 0
      ) {
        const error = new Error(
          "This request does not contain valid items"
        );
        error.statusCode = 400;
        throw error;
      }

      let reviewedItems;

      if (status === "Rejected") {
        reviewedItems = requestData.items.map((item) => ({
          ...item,
          approvedQuantity: 0,
        }));
      } else {
        if (
          !Array.isArray(items) ||
          items.length !== requestData.items.length
        ) {
          const error = new Error(
            "Provide an approved quantity for every requested item"
          );
          error.statusCode = 400;
          throw error;
        }

        const approvalMap = new Map();

        for (const approval of items) {
          if (
            typeof approval.itemId !== "string" ||
            !Number.isSafeInteger(approval.approvedQuantity) ||
            approval.approvedQuantity < 0
          ) {
            const error = new Error(
              "Each item must have a valid approved quantity"
            );
            error.statusCode = 400;
            throw error;
          }

          if (approvalMap.has(approval.itemId)) {
            const error = new Error(
              "Duplicate item approval was provided"
            );
            error.statusCode = 400;
            throw error;
          }

          approvalMap.set(
            approval.itemId,
            approval.approvedQuantity
          );
        }

        reviewedItems = requestData.items.map((item) => {
          if (!approvalMap.has(item.itemId)) {
            const error = new Error(
              `Approved quantity missing for ${item.itemName}`
            );
            error.statusCode = 400;
            throw error;
          }

          const approvedQuantity = approvalMap.get(item.itemId);

          if (approvedQuantity > item.requestedQuantity) {
            const error = new Error(
              `Approved quantity cannot exceed requested quantity for ${item.itemName}`
            );
            error.statusCode = 400;
            throw error;
          }

          return {
            ...item,
            approvedQuantity,
          };
        });

        if (
          !reviewedItems.some(
            (item) => item.approvedQuantity > 0
          )
        ) {
          const error = new Error(
            "Approve at least one item with a quantity greater than zero, or reject the request"
          );
          error.statusCode = 400;
          throw error;
        }
      }

      const now = new Date();

      const updateData = {
        items: reviewedItems,
        status,
        adminComment: adminComment.trim(),
        reviewedBy: req.user.email || req.user.uid,
        reviewedAt: now,
        updatedAt: now,
      };

      transaction.update(requestRef, updateData);

      return {
        id: requestDoc.id,
        ...requestData,
        ...updateData,
      };
    });

    return res.status(200).json({
      success: true,
      message:
        status === "Approved"
          ? "Department request approved successfully"
          : "Department request rejected successfully",
      request: updatedRequest,
    });
  } catch (error) {
    console.error("Review department request error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode
        ? error.message
        : "Failed to review department request",
    });
  }
});

// GET: Retrieve active stationery items
router.get("/items", requireRequestAccess, async (req, res) => {
  try {
    const snapshot = await db
      .collection("items")
      .orderBy("name")
      .get();

    const items = snapshot.docs
      .filter((doc) => {
        const data = doc.data();

        return (
          data.isActive === true &&
          data.isDeleted !== true
        );
      })
      .map((doc) => ({
        id: doc.id,
        name: doc.data().name,
        unit: doc.data().unit,
      }));

    return res.status(200).json({
      success: true,
      items,
    });
  } catch (error) {
    console.error("Error retrieving stationery catalogue:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve stationery catalogue",
    });
  }
});

// GET: Retrieve requests belonging to the logged-in user
router.get("/my", requireRequestAccess, async (req, res) => {
  try {
    const snapshot = await db
      .collection("departmentRequests")
      .where("requestedByUid", "==", req.user.uid)
      .get();

    const requests = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    requests.sort((a, b) => {
      const dateA = a.submittedAt?.toMillis
        ? a.submittedAt.toMillis()
        : new Date(a.submittedAt || 0).getTime();

      const dateB = b.submittedAt?.toMillis
        ? b.submittedAt.toMillis()
        : new Date(b.submittedAt || 0).getTime();

      return dateB - dateA;
    });

    return res.status(200).json({
      success: true,
      requests,
    });
  } catch (error) {
    console.error("Error retrieving user requests:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve your requests",
    });
  }
});

// POST: Submit a new stationery request
router.post("/", requireRequestAccess, async (req, res) => {
  try {
    const departmentId = req.user.departmentId || null;
    const userRole = req.user.role;

    const {
      requestedBy,
      requiredDate,
      purpose,
      remarks = "",
      items,
    } = req.body;

    if (userRole === "department" && !departmentId) {
      return res.status(403).json({
        success: false,
        message: "Department account is not linked to a department",
      });
    }

    if (
      typeof requestedBy !== "string" ||
      !requestedBy.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Requested By name is required",
      });
    }

    if (
      typeof requiredDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(requiredDate) ||
      Number.isNaN(Date.parse(`${requiredDate}T00:00:00`))
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid required date is required",
      });
    }

    if (
      typeof purpose !== "string" ||
      !purpose.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Request purpose is required",
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Add at least one stationery item",
      });
    }

    if (items.length > 50) {
      return res.status(400).json({
        success: false,
        message: "A maximum of 50 item lines is allowed",
      });
    }

    if (
      typeof remarks !== "string" ||
      remarks.length > 1000
    ) {
      return res.status(400).json({
        success: false,
        message: "Remarks must be 1000 characters or fewer",
      });
    }

    const requestedItems = new Map();

    for (const item of items) {
      if (
        typeof item.itemId !== "string" ||
        !item.itemId.trim() ||
        !Number.isSafeInteger(item.quantity) ||
        item.quantity <= 0
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Each item must have a valid item ID and positive whole-number quantity",
        });
      }

      const previousQuantity =
        requestedItems.get(item.itemId) || 0;

      const combinedQuantity =
        previousQuantity + item.quantity;

      if (!Number.isSafeInteger(combinedQuantity)) {
        return res.status(400).json({
          success: false,
          message: "Requested quantity is too large",
        });
      }

      requestedItems.set(item.itemId, combinedQuantity);
    }

    // Department Users must have an active department.
    // Warehouse Admin requests are recorded under Warehouse.
    let departmentName = "Warehouse";

    if (userRole === "department") {
      const departmentRef = db
        .collection("departments")
        .doc(departmentId);

      const departmentDoc = await departmentRef.get();

      if (
        !departmentDoc.exists ||
        departmentDoc.data().isActive !== true
      ) {
        return res.status(403).json({
          success: false,
          message: "Department is inactive or unavailable",
        });
      }

      const departmentData = departmentDoc.data();

      departmentName =
        departmentData.departmentName ||
        departmentData.name ||
        "Department";
    }

    const validatedItems = [];

    for (const [itemId, quantity] of requestedItems.entries()) {
      const itemRef = db.collection("items").doc(itemId);
      const itemDoc = await itemRef.get();

      if (
        !itemDoc.exists ||
        itemDoc.data().isActive !== true ||
        itemDoc.data().isDeleted === true
      ) {
        return res.status(400).json({
          success: false,
          message: `Selected inventory item is unavailable: ${itemId}`,
        });
      }

      const itemData = itemDoc.data();

      validatedItems.push({
        itemId,
        itemName: itemData.name,
        unit: itemData.unit,
        requestedQuantity: quantity,
        approvedQuantity: null,
        issuedQuantity: 0,
      });
    }

    const now = new Date();

    const requestData = {
      departmentId,
      departmentName,
      requestedBy: requestedBy.trim(),
      requestedByUid: req.user.uid,
      requesterEmail: req.user.email || "",
      requesterRole: userRole,
      requiredDate,
      purpose: purpose.trim(),
      remarks: remarks.trim(),
      items: validatedItems,
      status: "Pending",
      submittedAt: now,
      updatedAt: now,
      adminComment: "",
      reviewedBy: null,
      reviewedAt: null,
    };

    const requestRef = await db
      .collection("departmentRequests")
      .add(requestData);

    return res.status(201).json({
      success: true,
      message: "Stationery request submitted successfully",
      request: {
        id: requestRef.id,
        ...requestData,
      },
    });
  } catch (error) {
    console.error("Error submitting department request:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to submit stationery request",
    });
  }
});

export default router;
