import express from "express";
import { PDFDocument, rgb, StandardFonts } from "@cantoo/pdf-lib";


const router = express.Router();
import dotenv from "dotenv";
dotenv.config();

router.post("/generate-protected-pdf", async (req, res) => {
  try {
    const { caseData } = req.body;

    // INTERNAL HARDCODED PASSWORD (Users won't see this)
    const SECRET_SYSTEM_PASSWORD = process.env.PDF_PASSWORD;

    // 1. Initialize Document
    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([600, 750]);
    const { width, height } = page.getSize();
    const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);

    // 2. Header UI
    page.drawRectangle({
      x: 0,
      y: height - 50,
      width: width,
      height: 50,
      color: rgb(0.1, 0.14, 0.25),
    });

    page.drawText("SECURE CASE REPORT", { x: 30, y: height - 32, size: 16, font: boldFont, color: rgb(1, 1, 1) });
    page.drawText(`ID: ${caseData.id}`, { x: width - 100, y: height - 32, size: 10, font: regularFont, color: rgb(1, 1, 1) });

    // 3. Table/Details logic
    let yPos = height - 100;
    const drawRow = (label, value, isGray) => {
      if (isGray) {
        page.drawRectangle({ x: 30, y: yPos - 5, width: width - 60, height: 18, color: rgb(0.97, 0.98, 0.99) });
      }
      page.drawText(label, { x: 40, y: yPos, size: 10, font: boldFont, color: rgb(0.3, 0.3, 0.3) });
      page.drawText(String(value || "N/A"), { x: 200, y: yPos, size: 10, font: regularFont, color: rgb(0.1, 0.1, 0.1) });
      yPos -= 25;
    };

    const fields = [
      ["Assigned Provider", caseData.assignedProvider],
      ["Company Name", caseData.companyName],
      ["Incident Location", caseData.incidentLocation],
      ["Point of Contact", caseData.contactFirstName],
      ["Employee Name", caseData.empFirstName],
      ["Injury Date", caseData.injuryDate],
      ["Current Status", caseData.caseStatus],
    ];

    fields.forEach((f, i) => drawRow(f[0], f[1], i % 2 === 0));

    // 4. Footer
    page.drawLine({ start: { x: 30, y: 50 }, end: { x: width - 30, y: 50 }, thickness: 1, color: rgb(0.8, 0.8, 0.8) });
    page.drawText(`Confidential Document - Generated ${new Date().toLocaleDateString()}`, { 
      x: 30, y: 35, size: 8, font: regularFont, color: rgb(0.5, 0.5, 0.5) 
    });

    // 5. APPLY ENCRYPTION
    // The user will be prompted for SECRET_SYSTEM_PASSWORD when opening the file.
    await pdfDoc.encrypt({
      userPassword: SECRET_SYSTEM_PASSWORD,
      ownerPassword: `master-${Math.random()}`, 
      permissions: {
        printing: 'highResolution',
        copying: false,
        modifying: false,
      },
    });

    // 6. Finalize and Send
    const pdfBytes = await pdfDoc.save();
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=protected-case-${caseData.id}.pdf`);
    res.send(Buffer.from(pdfBytes));

  } catch (error) {
    console.error("Critical PDF Generation Error:", error);
    res.status(500).json({ message: "Internal Server Error during PDF generation" });
  }
});

export default router;