
import dotenv from "dotenv";
dotenv.config();
import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import CaseRouter from "./routers/case.routes.js";
import PdfRouter from "./routers/pdfRoutes.js";
console.log("ENV TEST:", process.env.CLOUDINARY_API_SECRET);
const app = express();
app.use(cors({
  origin: ["http://localhost:5173", "http://192.168.2.218:5173"],
  credentials: true,
}));

app.use(express.json());

// Test route
app.get("/", (req, res) => {
  res.send("API is running...");
});

app.use("/api/cases", CaseRouter);
app.use("/api/pdf", PdfRouter);

// MongoDB connection
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("MongoDB Connected"))
  .catch((err) => console.log(err));

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});