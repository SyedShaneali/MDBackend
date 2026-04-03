import mongoose from "mongoose";

const caseSchema = new mongoose.Schema({

  // ─── Step 1 · Case Allocation Details ───────────────────────────────────────
  managingCompany:            { type: String, required: true },
  assignedProvider:           { type: String },
  assignedSecondaryProvider:  { type: String },
  reportingStructure1:        { type: String },
  reportingStructure2:        { type: String },
  dateIndustrialMDNotified:   { type: Date, required: true },

  // ─── Step 2 · Reported Company & Point of Contact Details ───────────────────
  companyPOCFirstName:        { type: String, required: true },
  companyPOCLastName:         { type: String, required: true },
  companyPOCJobTitle:         { type: String, required: true },
  companyPOCPhoneNumber:      { type: String, required: true },
  altPOCFullName:             { type: String },
  altPOCJobTitle:             { type: String },
  altPOCPhoneNumber:          { type: String },
  altPOCNotes:                { type: String },
  reportedCompanyName:        { type: String },
  reportedRegion:             { type: String },
  reportedProjectNameNumber:  { type: String },
  reportedProjectCity:        { type: String },
  reportedProjectState:       { type: String },

  // ─── Step 3 · Reported Employee Details ─────────────────────────────────────
  empFirstName:               { type: String, required: true },
  empLastName:                { type: String, required: true },
  empDateOfBirth:             { type: Date },
  empAge:                     { type: Number, required: true },
  empJobTitle:                { type: String },
  empEmployingCompany:        { type: String },

  // ─── Step 4 · Reported Injury Details ───────────────────────────────────────
  reportedDateOfInjury:       { type: Date,   required: true },
  reportedTimeOfInjury:       { type: String, required: true },
  reportedTimeOfInjuryAMPM:   { type: String, required: true, enum: ["AM", "PM"] },
  reportedTimeZone:           { type: String },
  reportedDateCompanyNotified:{ type: Date,   required: true },
  reportedBodyPartInjured:    { type: String },
  reportedSideOfBodyInjured:  { type: String },
  reportedTranslationNeeds:   { type: String },
  reportedDescriptionOfInjury:{ type: String },

  // ─── Step 5 · Industrial MD Provider Documented Details ─────────────────────
  tobaccoNicotineHistory:     { type: String, default: "Unknown" },
  tetanusStatus:              { type: String, default: "Non-Contributory" },
  medicationAllergyDetails:   { type: String },
  pertinentMedicalHistory:    { type: String },
  nonPertinentMedicalHistory: { type: String, default: "None Stated:" },
  mechanismOfInjury:          { type: String },
  descriptionOfSymptoms:      { type: String },
  bodyPartInjured:            { type: String },
  sideOfBodyInjured:          { type: String },
  eventNatureSourceOfInjury:  { type: String },
  oshaReportingOutcome:       { type: String, default: "Non-Recordable/Lost Time" },

  // ─── Step 6 · Treatment Recommendations ─────────────────────────────────────
  treatmentRecommendations: [
    {
      dateOfTreatment: { type: Date },
      title:           { type: String },
      details:         { type: String },
    }
  ],
  assessmentSummaryAndRemarks:    { type: String },
  workRelatedDetermination:       { type: String, default: "Work-Related" },
  dispositionOfCare:              { type: String, default: "On-Site, IMD Managed" },
  additionalCaseNotes:            { type: String },
  internalCaseNotes:              { type: String },

  // ─── Step 7 · Follow-Up & Case Management Tasks ──────────────────────────────
  followUpTasks: [
    {
      description: { type: String },
      dueDate:     { type: Date },
      details:     { type: String },
      status:      { type: String, enum: ["pending", "in_progress", "completed", "cancelled"] },
    }
  ],
  caseUploads: [
    {
      fileName:        { type: String },
      contentType:     { type: String },
      visibleToClient: { type: Boolean, default: false },
      fileUrl:         { type: String },
      publicId:        { type: String },
    }
  ],

  // ─── Tracking ────────────────────────────────────────────────────────────────
  formFillDurationMs: { type: Number },

  // ─── Versioning ──────────────────────────────────────────────────────────────
  currentVersion: { type: Number, default: 1 },
  versionHistory: [
    {
      version:  { type: Number },
      editedAt: { type: Date, default: Date.now },
      snapshot: { type: mongoose.Schema.Types.Mixed },
    }
  ],

}, { timestamps: true });

export default mongoose.model("Case", caseSchema);