import { marked } from "marked";
import JSZip from "jszip";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

export interface EpubChapter {
  title: string;
  markdown: string;
}

export interface EpubMetadata {
  title: string;
  author: string | null;
  subtitle: string | null;
  language: string | null;
  publisher: string | null;
  copyright: string | null;
  isbn: string | null;
  description: string | null;
  coverImagePath: string | null; // absolute path on disk, already resolved
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** marked emits HTML5 void elements unclosed; EPUB requires well-formed XHTML. */
function toXhtmlFragment(html: string): string {
  return html
    .replace(/<br>/g, "<br/>")
    .replace(/<hr>/g, "<hr/>")
    .replace(/<img ([^>]*[^/])>/g, "<img $1/>");
}

function chapterFileName(index: number): string {
  return `chapter-${String(index + 1).padStart(3, "0")}.xhtml`;
}

const XHTML_WRAPPER = (title: string, bodyHtml: string, cssHref = "styles.css") => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
<head>
  <meta charset="UTF-8"/>
  <title>${escapeXml(title)}</title>
  <link rel="stylesheet" type="text/css" href="${cssHref}"/>
</head>
<body>
${bodyHtml}
</body>
</html>`;

const STYLES_CSS = `
body { font-family: serif; line-height: 1.6; margin: 1.5em; }
h1 { font-size: 1.6em; margin-bottom: 1em; text-align: center; }
h2 { font-size: 1.2em; margin-top: 1.5em; }
p { margin: 0 0 1em; text-indent: 1.2em; }
p:first-of-type, h1 + p, h2 + p { text-indent: 0; }
blockquote { margin: 1em 2em; font-style: italic; }
hr { width: 40%; margin: 2em auto; border: none; border-top: 1px solid #999; }
.cover { text-align: center; margin: 0; padding: 0; }
.cover img { max-width: 100%; max-height: 100vh; }
.title-page { text-align: center; margin-top: 30%; }
.title-page h1 { font-size: 2em; }
.title-page .author { font-size: 1.2em; margin-top: 1em; }
`;

/**
 * Build a standards-compliant EPUB 3 file (with an EPUB2 NCX fallback for
 * older readers). Voice assignment, recording status, and production notes
 * never appear here — only the clean chapter markdown (doc §37).
 */
export async function buildEpub(meta: EpubMetadata, chapters: EpubChapter[]): Promise<Buffer> {
  const zip = new JSZip();
  const uuid = `urn:uuid:${randomUUID()}`;
  const language = meta.language || "en";
  const coverExt = meta.coverImagePath ? path.extname(meta.coverImagePath).replace(".", "") || "jpg" : null;
  const coverMediaType = coverExt === "png" ? "image/png" : "image/jpeg";

  // 1. mimetype — must be the first entry, stored uncompressed.
  zip.file("mimetype", "application/epub+zip", { compression: "STORE" });

  // 2. container.xml
  zip.file(
    "META-INF/container.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
  );

  const oebps = zip.folder("OEBPS")!;
  oebps.file("styles.css", STYLES_CSS);

  // 3. Cover (optional)
  let coverFileName: string | null = null;
  if (meta.coverImagePath && fs.existsSync(meta.coverImagePath)) {
    coverFileName = `cover.${coverExt}`;
    oebps.folder("images")!.file(coverFileName, fs.readFileSync(meta.coverImagePath));
    oebps.file(
      "cover.xhtml",
      XHTML_WRAPPER(meta.title, `<div class="cover"><img src="images/${coverFileName}" alt="Cover"/></div>`)
    );
  }

  // 4. Title page
  oebps.file(
    "title.xhtml",
    XHTML_WRAPPER(
      meta.title,
      `<div class="title-page">
        <h1>${escapeXml(meta.title)}</h1>
        ${meta.subtitle ? `<h2>${escapeXml(meta.subtitle)}</h2>` : ""}
        ${meta.author ? `<p class="author">${escapeXml(meta.author)}</p>` : ""}
      </div>`
    )
  );

  // 5. Chapters
  const chapterFiles = chapters.map((c, i) => {
    const bodyHtml = toXhtmlFragment(marked.parse(c.markdown, { async: false }) as string);
    const fileName = chapterFileName(i);
    oebps.file(fileName, XHTML_WRAPPER(c.title, `<h1>${escapeXml(c.title)}</h1>\n${bodyHtml}`));
    return fileName;
  });

  // 6. Navigation (EPUB3 nav + EPUB2 NCX for older reader compatibility)
  const navItems = chapters.map((c, i) => `<li><a href="${chapterFileName(i)}">${escapeXml(c.title)}</a></li>`).join("\n");
  oebps.file(
    "nav.xhtml",
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
<head><meta charset="UTF-8"/><title>Table of Contents</title></head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>Table of Contents</h1>
    <ol>
${navItems}
    </ol>
  </nav>
</body>
</html>`
  );

  const navPoints = chapters
    .map((c, i) => `<navPoint id="navpoint-${i + 1}" playOrder="${i + 1}"><navLabel><text>${escapeXml(c.title)}</text></navLabel><content src="${chapterFileName(i)}"/></navPoint>`)
    .join("\n");
  oebps.file(
    "toc.ncx",
    `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="${uuid}"/>
  </head>
  <docTitle><text>${escapeXml(meta.title)}</text></docTitle>
  <navMap>
${navPoints}
  </navMap>
</ncx>`
  );

  // 7. Package document (content.opf)
  const manifestItems = [
    `<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`,
    `<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>`,
    `<item id="css" href="styles.css" media-type="text/css"/>`,
    `<item id="title" href="title.xhtml" media-type="application/xhtml+xml"/>`,
    ...(coverFileName
      ? [
          `<item id="cover-image" href="images/${coverFileName}" media-type="${coverMediaType}" properties="cover-image"/>`,
          `<item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>`,
        ]
      : []),
    ...chapterFiles.map((f, i) => `<item id="chapter-${i + 1}" href="${f}" media-type="application/xhtml+xml"/>`),
  ].join("\n    ");

  const spineItems = [
    ...(coverFileName ? [`<itemref idref="cover"/>`] : []),
    `<itemref idref="title"/>`,
    ...chapterFiles.map((_, i) => `<itemref idref="chapter-${i + 1}"/>`),
  ].join("\n    ");

  oebps.file(
    "content.opf",
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="BookId">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="BookId">${meta.isbn ? escapeXml(meta.isbn) : uuid}</dc:identifier>
    <dc:title>${escapeXml(meta.title)}</dc:title>
    <dc:language>${escapeXml(language)}</dc:language>
    ${meta.author ? `<dc:creator>${escapeXml(meta.author)}</dc:creator>` : ""}
    ${meta.publisher ? `<dc:publisher>${escapeXml(meta.publisher)}</dc:publisher>` : ""}
    ${meta.description ? `<dc:description>${escapeXml(meta.description)}</dc:description>` : ""}
    ${meta.copyright ? `<dc:rights>${escapeXml(meta.copyright)}</dc:rights>` : ""}
    <meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d+Z$/, "Z")}</meta>
    ${coverFileName ? `<meta name="cover" content="cover-image"/>` : ""}
  </metadata>
  <manifest>
    ${manifestItems}
  </manifest>
  <spine toc="ncx">
    ${spineItems}
  </spine>
</package>`
  );

  return zip.generateAsync({ type: "nodebuffer", mimeType: "application/epub+zip" });
}
