"use client";

import { useEffect, useRef, useState } from "react";
import { Download as FaDownload, Printer as FaPrint } from "lucide-react";
import {
  answerPdfRequest,
  downloadSheets,
} from "@pravyo/cas/lib/client/pdfDownload";
import { showMessage } from "@pravyo/ui/dialogs";

// The unscaled sheet, so the PDF is full A4 whatever the screen width.
const sheets = () => document.querySelectorAll(".certificate-viewport-inner");
const PRINT_QUALITY = { pixelRatio: 3 };
const tellFailure = (error) => showMessage({ title: "The PDF could not be made", message: error.message });

export default function CertificatePrintActions({
  autoDownload = false,
  fileName = "Certificate",
}) {
  const answeredRef = useRef(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!autoDownload || answeredRef.current) return;
    answeredRef.current = true;
    answerPdfRequest(sheets(), fileName, PRINT_QUALITY).catch(tellFailure);
  }, [autoDownload, fileName]);

  const download = async () => {
    setDownloading(true);
    try {
      await downloadSheets(sheets(), fileName, PRINT_QUALITY);
    } catch (error) {
      tellFailure(error);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => window.print()}
        className="btn btn-secondary inline-flex items-center gap-2 transition-colors"
      >
        <FaPrint />
        Print
      </button>
      <button
        type="button"
        disabled={downloading}
        onClick={download}
        className="btn btn-primary inline-flex items-center gap-2 transition-colors"
      >
        <FaDownload />
        {downloading ? "Preparing PDF..." : "Download PDF"}
      </button>
    </>
  );
}
