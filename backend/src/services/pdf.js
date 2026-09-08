import PDFDocument from "pdfkit";

export function noteToPdfBuffer(note) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 64, size: "LETTER" });
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const lines = (note.content || "").split("\n");
    let firstHeading = true;

    for (const raw of lines) {
      const line = raw.trimEnd();
      if (line.startsWith("# ")) {
        if (!firstHeading) doc.moveDown(0.6);
        doc.font("Times-Bold").fontSize(20).fillColor("#1A2332").text(line.slice(2).trim());
        firstHeading = false;
        doc.moveDown(0.4);
      } else if (line.startsWith("## ")) {
        doc.moveDown(0.35);
        doc.font("Times-Bold").fontSize(14).fillColor("#1A2332").text(line.slice(3).trim());
        doc.moveDown(0.15);
      } else if (line.startsWith("### ")) {
        doc.moveDown(0.25);
        doc.font("Times-Bold").fontSize(12).fillColor("#1A2332").text(line.slice(4).trim());
        doc.moveDown(0.1);
      } else if (/^[-*]\s+/.test(line)) {
        doc.font("Times-Roman").fontSize(11).fillColor("#1A2332").text(`•  ${stripMd(line.replace(/^[-*]\s+/, ""))}`, {
          indent: 16,
        });
      } else if (/^\d+\.\s+/.test(line)) {
        doc.font("Times-Roman").fontSize(11).fillColor("#1A2332").text(stripMd(line), { indent: 16 });
      } else if (line.trim() === "") {
        doc.moveDown(0.25);
      } else {
        doc.font("Times-Roman").fontSize(11).fillColor("#1A2332").text(stripMd(line));
      }
    }

    doc.end();
  });
}

function stripMd(text) {
  return text.replace(/\*\*(.+?)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1").replace(/_(.+?)_/g, "$1");
}
