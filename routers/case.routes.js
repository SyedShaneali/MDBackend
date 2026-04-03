import express from "express";
import {
  upload,
  createCase,
  getAllCases,
  getCaseById,
  updateCase,
  deleteCase,
  toggleUploadVisibility,
  deleteUpload,
  getCaseVersions,
  restoreCaseVersion,
  getCaseVersion,
} from "../controllers/case.controller.js";

const router = express.Router();

// ── Core CRUD ────────────────────────────────────────────────────────────────
// upload.array("files") handles multipart/form-data + file attachments
// Falls back gracefully if no files are sent (regular JSON still works)
router.post(   "/",     upload.array("files"), createCase);
router.get(    "/",                            getAllCases);
router.get(    "/:id",                         getCaseById);
router.put(    "/:id",  upload.array("files"), updateCase);
router.delete( "/:id",                         deleteCase);


router.get(  "/:id/versions",                  getCaseVersions);
router.get(  "/:id/versions/:version",         getCaseVersion);
router.post( "/:id/versions/:version/restore", restoreCaseVersion);

// ── File-level operations (Step 7 Case Uploads) ──────────────────────────────
router.patch(  "/:id/uploads/:uploadIdx",      toggleUploadVisibility); // toggle visibleToClient
router.delete( "/:id/uploads/:uploadIdx",      deleteUpload);           // remove file from disk + DB

export default router;