import dotenv from "dotenv";
dotenv.config();

import { v2 as cloudinary } from "cloudinary";
import multer from "multer";
import CaseModel from "../models/Case.model.js";


cloudinary.config({
  cloud_name:  process.env.CLOUDINARY_CLOUD_NAME,
  api_key:     process.env.CLOUDINARY_API_KEY,
  api_secret:  process.env.CLOUDINARY_API_SECRET,
});
console.log("ENV TEST:", process.env.CLOUDINARY_API_SECRET);

const cloudinaryStorage = {
  _handleFile(req, file, cb) {
    const uploadStream = cloudinary.uploader.upload_stream(
      { folder: "cases", resource_type: "auto" },
      (error, result) => {
        if (error) return cb(error);
        cb(null, {
          path:         result.secure_url,
          filename:     result.public_id,
          mimetype:     file.mimetype,
          originalname: file.originalname,
        });
      }
    );
    file.stream.pipe(uploadStream);
  },
  _removeFile(_req, file, cb) {
    cloudinary.uploader.destroy(file.filename).then(() => cb(null)).catch(cb);
  },
};

export const upload = multer({ storage: cloudinaryStorage });

// ─── Fields that must be cast to Date ────────────────────────────────────────
const DATE_FIELDS = new Set([
  "dateIndustrialMDNotified",
  "reportedDateOfInjury",
  "reportedDateCompanyNotified",
  "empDateOfBirth",
]);

// ─── Fields that must be cast to Number ──────────────────────────────────────
const NUMBER_FIELDS = new Set(["empAge", "formFillDurationMs"]);

const parseBody = (rawBody) => {
  const body = {};
  if (!rawBody) return body;

  for (const [key, val] of Object.entries(rawBody)) {
    if (
      val === undefined ||
      val === null ||
      val === "" ||
      val === "undefined" ||
      val === "null"
    ) {
      continue;
    }

    if (typeof val === "string" && (val.startsWith("[") || val.startsWith("{"))) {
      try {
        const parsed = JSON.parse(val);

        if (key === "followUpTasks" && Array.isArray(parsed)) {
          body[key] = parsed.map((task) => ({
            ...task,
            dueDate: task.dueDate ? new Date(task.dueDate) : undefined,
          }));
          continue;
        }

        if (key === "treatmentRecommendations" && Array.isArray(parsed)) {
          body[key] = parsed.map((rec) => ({
            ...rec,
            dateOfTreatment: rec.dateOfTreatment ? new Date(rec.dateOfTreatment) : undefined,
          }));
          continue;
        }

        body[key] = parsed;
        continue;
      } catch (_) {}
    }

    if (DATE_FIELDS.has(key)) {
      const d = new Date(val);
      if (!isNaN(d.getTime())) {
        body[key] = d;
      }
      continue;
    }

    if (NUMBER_FIELDS.has(key)) {
      const n = Number(val);
      if (!isNaN(n)) {
        body[key] = n;
      }
      continue;
    }

    body[key] = val;
  }

  return body;
};

// ─── Create ───────────────────────────────────────────────────────────────────
export const createCase = async (req, res) => {
  try {
    const body  = parseBody(req.body);
    const files = req.files || [];
    const meta  = Array.isArray(body.caseUploads) ? body.caseUploads : [];

    body.caseUploads = files.map((file, idx) => ({
      fileName:        file.originalname,
      contentType:     file.mimetype,
      fileUrl:         file.path,
      publicId:        file.filename,
      visibleToClient: meta[idx]?.visibleToClient === true || meta[idx]?.visibleToClient === "true",
    }));

    const newCase = await CaseModel.create(body);
    res.status(201).json({ success: true, data: newCase });
  } catch (error) {
    console.error("Create Error:", error);
    res.status(400).json({ success: false, message: error.message });
  }
};

// ─── Update ───────────────────────────────────────────────────────────────────
export const updateCase = async (req, res) => {
  try {
    const body     = parseBody(req.body);
    const existing = await CaseModel.findById(req.params.id);

    if (!existing) {
      return res.status(404).json({ success: false, message: "Case not found" });
    }

    // ─── Snapshot current state into versionHistory ────────────────────────
    const snapshot = existing.toObject();
    delete snapshot.versionHistory; // prevent nested history inside history
    delete snapshot.__v;

    body.versionHistory = [
      ...existing.versionHistory,
      {
        version:  existing.currentVersion,
        editedAt: new Date(),
        snapshot,
      },
    ];
    body.currentVersion = existing.currentVersion + 1;

    // ─── Handle file deletions from Cloudinary ─────────────────────────────
    if (Array.isArray(body.caseUploads)) {
      const keptPublicIds = new Set(
        body.caseUploads
          .filter((u) => u.publicId)
          .map((u) => u.publicId)
      );

      const deletedUploads = existing.caseUploads.filter(
        (u) => u.publicId && !keptPublicIds.has(u.publicId)
      );

      await Promise.all(
        deletedUploads.map((u) => cloudinary.uploader.destroy(u.publicId))
      );
    }

    // ─── Handle new file uploads ───────────────────────────────────────────
    if (req.files && req.files.length > 0) {
      const newFiles = req.files.map((file) => ({
        fileName:        file.originalname,
        contentType:     file.mimetype,
        fileUrl:         file.path,
        publicId:        file.filename,
        visibleToClient: false,
      }));

      const keptExisting = existing.caseUploads.filter((u) =>
        body.caseUploads?.some((ku) => ku.publicId === u.publicId)
      );

      body.caseUploads = [...keptExisting, ...newFiles];
    }

    const updated = await CaseModel.findByIdAndUpdate(
      req.params.id,
      body,
      { new: true, runValidators: true }
    );

    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    console.error("Update Error:", error);
    res.status(400).json({ success: false, message: error.message });
  }
};

// ─── Get All ──────────────────────────────────────────────────────────────────
export const getAllCases = async (req, res) => {
  try {
    const data = await CaseModel.find().sort({ createdAt: -1 });
    res.json({ success: true, data });
  } catch (error) {
    console.error("Get All Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ─── Get By ID ────────────────────────────────────────────────────────────────
export const getCaseById = async (req, res) => {
  try {
    const data = await CaseModel.findById(req.params.id);
    if (!data) {
      return res.status(404).json({ success: false, message: "Case not found" });
    }
    res.json({ success: true, data });
  } catch (error) {
    console.error("Get By ID Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ─── Delete Case ──────────────────────────────────────────────────────────────
export const deleteCase = async (req, res) => {
  try {
    const deleted = await CaseModel.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: "Case not found" });
    }
    res.json({ success: true });
  } catch (error) {
    console.error("Delete Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ─── Toggle Upload Visibility ─────────────────────────────────────────────────
export const toggleUploadVisibility = async (req, res) => {
  try {
    const { id, uploadIdx } = req.params;
    const caseDoc = await CaseModel.findById(id);
    if (!caseDoc) return res.status(404).json({ success: false, message: "Case not found" });

    const idx = parseInt(uploadIdx, 10);
    if (!caseDoc.caseUploads[idx]) {
      return res.status(404).json({ success: false, message: "Upload not found" });
    }

    caseDoc.caseUploads[idx].visibleToClient = !caseDoc.caseUploads[idx].visibleToClient;
    await caseDoc.save();

    res.json({ success: true, data: caseDoc });
  } catch (error) {
    console.error("toggleUploadVisibility Error:", error);
    res.status(400).json({ success: false, message: error.message });
  }
};

// ─── Delete Single Upload ─────────────────────────────────────────────────────
export const deleteUpload = async (req, res) => {
  try {
    const { id, uploadIdx } = req.params;
    const caseDoc = await CaseModel.findById(id);
    if (!caseDoc) return res.status(404).json({ success: false, message: "Case not found" });

    const idx = parseInt(uploadIdx, 10);
    const uploadEntry = caseDoc.caseUploads[idx];
    if (!uploadEntry) {
      return res.status(404).json({ success: false, message: "Upload not found" });
    }

    if (uploadEntry.publicId) {
      await cloudinary.uploader.destroy(uploadEntry.publicId);
    }

    caseDoc.caseUploads.splice(idx, 1);
    await caseDoc.save();

    res.json({ success: true, data: caseDoc });
  } catch (error) {
    console.error("deleteUpload Error:", error);
    res.status(400).json({ success: false, message: error.message });
  }
};


// ─── GET /api/cases/:id/versions
// Returns a list of all versions (lightweight — no full snapshot in list)
export const getCaseVersions = async (req, res) => {
  try {
    const caseDoc = await CaseModel.findById(req.params.id).select(
      "currentVersion versionHistory createdAt updatedAt"
    );
 
    if (!caseDoc) {
      return res.status(404).json({ success: false, message: "Case not found" });
    }
 
    // Build version list: current + all history entries
    const versions = [
      {
        version:     caseDoc.currentVersion,
        label:       `Version ${caseDoc.currentVersion} (Current)`,
        isCurrent:   true,
        editedAt:    caseDoc.updatedAt,
      },
      // Reverse so newest history first (skip current duplicate if stored)
      ...caseDoc.versionHistory
        .slice()
        .reverse()
        .filter((v) => v.version !== caseDoc.currentVersion)
        .map((v) => ({
          version:   v.version,
          label:     `Version ${v.version}`,
          isCurrent: false,
          editedAt:  v.editedAt,
        })),
    ];
 
    return res.json({ success: true, data: versions });
  } catch (err) {
    console.error("getCaseVersions error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};
 
// ─── GET /api/cases/:id/versions/:version
// Returns the full snapshot of a specific version number
export const getCaseVersion = async (req, res) => {
  try {
    const caseDoc = await CaseModel.findById(req.params.id);
    if (!caseDoc) {
      return res.status(404).json({ success: false, message: "Case not found" });
    }
 
    const requestedVersion = parseInt(req.params.version, 10);
 
    // If requesting the current version, return the live document
    if (requestedVersion === caseDoc.currentVersion) {
      return res.json({
        success:   true,
        isCurrent: true,
        version:   caseDoc.currentVersion,
        editedAt:  caseDoc.updatedAt,
        data:      caseDoc.toObject(),
      });
    }
 
    // Look for it in versionHistory
    const historyEntry = caseDoc.versionHistory.find(
      (v) => v.version === requestedVersion
    );
 
    if (!historyEntry) {
      return res.status(404).json({
        success: false,
        message: `Version ${requestedVersion} not found`,
      });
    }
 
    return res.json({
      success:   true,
      isCurrent: false,
      version:   historyEntry.version,
      editedAt:  historyEntry.editedAt,
      data:      historyEntry.snapshot,
    });
  } catch (err) {
    console.error("getCaseVersion error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};
 
// ─── POST /api/cases/:id/versions/:version/restore
// Restores a historical version as the new current (saves current first)
export const restoreCaseVersion = async (req, res) => {
  try {
    const caseDoc = await CaseModel.findById(req.params.id);
    if (!caseDoc) {
      return res.status(404).json({ success: false, message: "Case not found" });
    }
 
    const requestedVersion = parseInt(req.params.version, 10);
 
    if (requestedVersion === caseDoc.currentVersion) {
      return res.status(400).json({
        success: false,
        message: "This is already the current version",
      });
    }
 
    const historyEntry = caseDoc.versionHistory.find(
      (v) => v.version === requestedVersion
    );
 
    if (!historyEntry) {
      return res.status(404).json({
        success: false,
        message: `Version ${requestedVersion} not found`,
      });
    }
 
    // Snapshot current state before overwriting
    const currentSnapshot = caseDoc.toObject();
    delete currentSnapshot._id;
    delete currentSnapshot.__v;
    delete currentSnapshot.versionHistory;
 
    caseDoc.versionHistory.push({
      version:  caseDoc.currentVersion,
      editedAt: caseDoc.updatedAt,
      snapshot: currentSnapshot,
    });
 
    // Apply the historical snapshot fields onto the document
    const snap = historyEntry.snapshot;
    const SKIP = new Set(["_id", "__v", "versionHistory", "currentVersion", "createdAt", "updatedAt"]);
 
    Object.keys(snap).forEach((key) => {
      if (!SKIP.has(key)) caseDoc[key] = snap[key];
    });
 
    caseDoc.currentVersion = caseDoc.currentVersion + 1;
 
    await caseDoc.save();
 
    return res.json({
      success: true,
      message: `Restored to version ${requestedVersion}. New version is ${caseDoc.currentVersion}.`,
      data:    caseDoc,
    });
  } catch (err) {
    console.error("restoreCaseVersion error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};