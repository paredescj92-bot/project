export type ExtractResult = { text: string; warning?: string };

const MAX_BYTES = 25 * 1024 * 1024;

export const ACCEPTED_INPUT = ".pdf,.docx,.doc,.pptx,.txt,.md,.csv,image/*";

function warnLegacy(ext: string): ExtractResult {
  return {
    text: "",
    warning:
      ext === ".doc"
        ? "This is a legacy Word (.doc) file. Please re-save it as .docx in Word, or copy and paste the text directly."
        : "This looks like a scanned document or image with no selectable text. Export the text, or paste the key content directly.",
  };
}

async function extractPdf(file: File): Promise<ExtractResult> {
  const pdfjs = await import("pdfjs-dist");
  // `?url` lets Vite emit the worker as an asset in dev and build; this keeps extraction off the main thread.
  const { default: workerUrl } = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const buf = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: buf }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (pageText) pages.push(pageText);
  }
  if (pages.length === 0) return warnLegacy(".pdf");
  return { text: pages.join("\n\n") };
}

async function extractDocx(file: File): Promise<ExtractResult> {
  const mammoth = await import("mammoth");
  const { value } = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
  return { text: value.replace(/\n{3,}/g, "\n\n").trim() };
}

async function extractPptx(file: File): Promise<ExtractResult> {
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const slideNames = Object.keys(zip.files)
    .filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))
    .sort((a, b) => {
      const na = Number(a.match(/slide(\d+)/)?.[1] ?? 0);
      const nb = Number(b.match(/slide(\d+)/)?.[1] ?? 0);
      return na - nb;
    });

  const slides: string[] = [];
  for (let i = 0; i < slideNames.length; i++) {
    const xml = await zip.files[slideNames[i]].async("string");
    // <a:t> runs hold the visible text of each shape
    const runs = [...xml.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map((m) =>
      m[1]
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'"),
    );
    const joined = runs.join("\n").trim();
    if (joined) slides.push(`SLIDE ${i + 1}\n${joined}`);
  }
  if (slides.length === 0) return warnLegacy(".pptx");
  return { text: slides.join("\n\n") };
}

async function extractImage(): Promise<ExtractResult> {
  return {
    text: "",
    warning:
      "Text cannot be read straight from images. If this is a Canva or slide export, export it as PDF or PPTX instead; otherwise paste the key content directly.",
  };
}

export async function extractTextFromFile(file: File): Promise<ExtractResult> {
  if (file.size > MAX_BYTES) {
    return { text: "", warning: "That file is larger than 25 MB. Split it or paste the key parts." };
  }
  const name = file.name.toLowerCase();
  const ext = name.slice(name.lastIndexOf("."));

  try {
    if (ext === ".pdf" || file.type === "application/pdf") return await extractPdf(file);
    if (ext === ".docx") return await extractDocx(file);
    if (ext === ".pptx") return await extractPptx(file);
    if (ext === ".doc") return warnLegacy(".doc");
    if ([".txt", ".md", ".csv"].includes(ext) || file.type.startsWith("text/")) {
      return { text: (await file.text()).trim() };
    }
    if (file.type.startsWith("image/")) return await extractImage();
    return { text: "", warning: "Unsupported file type. Use PDF, DOCX, PPTX, TXT, MD, CSV, or paste the text." };
  } catch (err) {
    return {
      text: "",
      warning:
        err instanceof Error && err.message.includes("password")
          ? "That file is password protected. Remove the password and try again."
          : "The file could not be read. Try exporting it as PDF or plain text.",
    };
  }
}
