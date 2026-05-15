/**
 * Generates a Kindle-optimized EPUB3 file.
 *
 * Kindle Direct Publishing (KDP) accepts EPUB3. This service creates
 * an EPUB that follows Amazon's Kindle Publishing Guidelines:
 * - Kindle-compatible HTML5 + CSS
 * - NCX + Nav TOC
 * - Cover image as first item (1600x2400 recommended)
 * - No unsupported CSS properties
 * - Semantic epub:type attributes
 */

import JSZip from "jszip";
import { v4 as uuidv4 } from "uuid";
import type { Book } from "../types";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function paragraphsToHtml(text: string): string {
  return text
    .split("\n")
    .filter((p) => p.trim())
    .map((p) => `<p>${escapeXml(p.trim())}</p>`)
    .join("\n    ");
}

function base64ToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(",")[1];
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// Kindle-safe CSS — no flexbox, no grid, basic typography only
const KINDLE_CSS = `
body {
  font-family: Georgia, "Times New Roman", serif;
  font-size: 1em;
  line-height: 1.6;
  margin: 0;
  padding: 0;
  color: #000;
  background: #fff;
  text-align: justify;
}
h1 {
  font-size: 1.8em;
  font-weight: bold;
  text-align: center;
  margin-top: 1em;
  margin-bottom: 0.5em;
  page-break-before: always;
  color: #000;
}
h2 {
  font-size: 1.4em;
  font-weight: bold;
  margin-top: 1.5em;
  margin-bottom: 0.4em;
  page-break-before: always;
  border-bottom: 1px solid #999;
  padding-bottom: 0.3em;
  color: #000;
}
p {
  margin: 0;
  padding: 0;
  text-indent: 1.5em;
  margin-bottom: 0.8em;
}
p.no-indent {
  text-indent: 0;
}
img {
  max-width: 100%;
  height: auto;
  display: block;
  margin: 1em auto;
}
.cover-page {
  text-align: center;
  page-break-after: always;
}
.cover-page img {
  max-width: 100%;
  max-height: 100%;
}
.toc-title {
  font-size: 1.4em;
  font-weight: bold;
  text-align: center;
  margin-bottom: 1em;
}
.toc-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.toc-list li {
  margin-bottom: 0.5em;
  font-size: 1em;
}
.toc-list a {
  color: #000;
  text-decoration: none;
}
.chapter-number {
  font-size: 0.9em;
  color: #555;
  text-align: center;
  margin-bottom: 0.3em;
}
.copyright {
  font-size: 0.85em;
  text-align: center;
  margin-top: 2em;
  color: #444;
}
`;

export async function generateKindleEpub(book: Book): Promise<Blob> {
  const zip = new JSZip();
  const bookId = uuidv4();
  const year = new Date().getFullYear();
  const authorName = book.author || "AI eBook Creator";
  const lang = book.language || "en";

  zip.file("mimetype", "application/epub+zip");

  zip.file(
    "META-INF/container.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:schemas:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
  );

  zip.file("OEBPS/styles/kindle.css", KINDLE_CSS);

  const allSections = [
    {
      id: "intro",
      title: "Introduction",
      content: book.introduction.content,
      image: book.introduction.image,
      epubType: "preface",
      chapterNum: "",
    },
    ...book.chapters.map((ch, i) => ({
      id: `chapter${i + 1}`,
      title: ch.title,
      content: ch.content,
      image: ch.image,
      epubType: "chapter",
      chapterNum: `Chapter ${i + 1}`,
    })),
    {
      id: "conclusion",
      title: "Conclusion",
      content: book.conclusion.content,
      image: book.conclusion.image,
      epubType: "conclusion",
      chapterNum: "",
    },
  ];

  const imageManifestItems: string[] = [];

  if (book.coverImage) {
    zip.file("OEBPS/images/cover.jpg", base64ToBytes(book.coverImage));
    imageManifestItems.push(
      `    <item id="cover-image" href="images/cover.jpg" media-type="image/jpeg" properties="cover-image"/>`
    );
  }

  for (const s of allSections) {
    if (s.image) {
      zip.file(`OEBPS/images/${s.id}.jpg`, base64ToBytes(s.image));
      imageManifestItems.push(
        `    <item id="img-${s.id}" href="images/${s.id}.jpg" media-type="image/jpeg"/>`
      );
    }
  }

  // Cover page
  const coverPage = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${lang}">
<head>
  <meta charset="UTF-8"/>
  <title>${escapeXml(book.title)}</title>
  <link rel="stylesheet" type="text/css" href="../styles/kindle.css"/>
</head>
<body epub:type="cover">
  <div class="cover-page">
    ${book.coverImage ? '<img src="../images/cover.jpg" alt="Book Cover"/>' : ""}
    <h1>${escapeXml(book.title)}</h1>
    <p><em>by ${escapeXml(authorName)}</em></p>
  </div>
</body>
</html>`;
  zip.file("OEBPS/text/cover.xhtml", coverPage);

  // Copyright page
  const copyrightPage = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${lang}">
<head>
  <meta charset="UTF-8"/>
  <title>Copyright</title>
  <link rel="stylesheet" type="text/css" href="../styles/kindle.css"/>
</head>
<body epub:type="copyright-page">
  <div class="copyright">
    <p>${escapeXml(book.title)}</p>
    <p>Copyright &#169; ${year} by ${escapeXml(authorName)}</p>
    <p>All rights reserved. No part of this publication may be reproduced, distributed, or transmitted in any form or by any means without prior written permission.</p>
    ${book.description ? `<p><em>${escapeXml(book.description)}</em></p>` : ""}
  </div>
</body>
</html>`;
  zip.file("OEBPS/text/copyright.xhtml", copyrightPage);

  // Chapter files
  for (const section of allSections) {
    const imgTag = section.image
      ? `\n    <img src="../images/${section.id}.jpg" alt="${escapeXml(section.title)}"/>`
      : "";

    const chapterNumTag = section.chapterNum
      ? `\n    <p class="chapter-number">${escapeXml(section.chapterNum)}</p>`
      : "";

    const html = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${lang}">
<head>
  <meta charset="UTF-8"/>
  <title>${escapeXml(section.title)}</title>
  <link rel="stylesheet" type="text/css" href="../styles/kindle.css"/>
</head>
<body epub:type="${section.epubType}">
  <section epub:type="${section.epubType}">${chapterNumTag}
    <h2>${escapeXml(section.title)}</h2>${imgTag}
    ${paragraphsToHtml(section.content)}
  </section>
</body>
</html>`;
    zip.file(`OEBPS/text/${section.id}.xhtml`, html);
  }

  // Inline TOC page (Kindle reads this)
  const tocLinks = allSections
    .map(
      (s, i) =>
        `      <li><a href="${s.id}.xhtml">${i > 0 && i < allSections.length - 1 ? `Chapter ${i}: ` : ""}${escapeXml(s.title)}</a></li>`
    )
    .join("\n");

  const tocPage = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${lang}">
<head>
  <meta charset="UTF-8"/>
  <title>Table of Contents</title>
  <link rel="stylesheet" type="text/css" href="../styles/kindle.css"/>
</head>
<body epub:type="frontmatter">
  <nav epub:type="toc" id="toc">
    <p class="toc-title">Table of Contents</p>
    <ol class="toc-list">
${tocLinks}
    </ol>
  </nav>
</body>
</html>`;
  zip.file("OEBPS/text/toc.xhtml", tocPage);

  // NCX (required for older Kindle devices)
  const navPoints = allSections
    .map(
      (s, i) => `    <navPoint id="nav-${s.id}" playOrder="${i + 3}">
      <navLabel><text>${escapeXml(s.title)}</text></navLabel>
      <content src="text/${s.id}.xhtml"/>
    </navPoint>`
    )
    .join("\n");

  const ncx = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE ncx PUBLIC "-//NISO//DTD ncx 2005-1//EN" "http://www.daisy.org/z3986/2005/ncx-2005-1.dtd">
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="urn:uuid:${bookId}"/>
    <meta name="dtb:depth" content="1"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle><text>${escapeXml(book.title)}</text></docTitle>
  <navMap>
    <navPoint id="nav-cover" playOrder="1">
      <navLabel><text>Cover</text></navLabel>
      <content src="text/cover.xhtml"/>
    </navPoint>
    <navPoint id="nav-toc" playOrder="2">
      <navLabel><text>Table of Contents</text></navLabel>
      <content src="text/toc.xhtml"/>
    </navPoint>
${navPoints}
  </navMap>
</ncx>`;
  zip.file("OEBPS/toc.ncx", ncx);

  const sectionManifest = allSections
    .map(
      (s) =>
        `    <item id="${s.id}" href="text/${s.id}.xhtml" media-type="application/xhtml+xml"/>`
    )
    .join("\n");

  const spineItems = [
    "cover",
    "copyright",
    "toc-page",
    ...allSections.map((s) => s.id),
  ]
    .map((id) => `    <itemref idref="${id}"/>`)
    .join("\n");

  const opf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="bookid" version="3.0" xml:lang="${lang}">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:opf="http://www.idpf.org/2007/opf">
    <dc:identifier id="bookid">urn:uuid:${bookId}</dc:identifier>
    <dc:title>${escapeXml(book.title)}</dc:title>
    <dc:creator id="creator">${escapeXml(authorName)}</dc:creator>
    <meta refines="#creator" property="role" scheme="marc:relators">aut</meta>
    <dc:language>${lang}</dc:language>
    <dc:description>${escapeXml(book.description || "")}</dc:description>
    <dc:date>${year}-01-01</dc:date>
    <dc:rights>Copyright &#169; ${year} ${escapeXml(authorName)}. All rights reserved.</dc:rights>
    <meta property="dcterms:modified">${new Date().toISOString().split(".")[0]}Z</meta>
    <meta name="cover" content="cover-image"/>
  </metadata>
  <manifest>
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
    <item id="nav" href="text/toc.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="css" href="styles/kindle.css" media-type="text/css"/>
    <item id="cover" href="text/cover.xhtml" media-type="application/xhtml+xml"/>
    <item id="copyright" href="text/copyright.xhtml" media-type="application/xhtml+xml"/>
    <item id="toc-page" href="text/toc.xhtml" media-type="application/xhtml+xml"/>
${sectionManifest}
${imageManifestItems.join("\n")}
  </manifest>
  <spine toc="ncx" page-progression-direction="ltr">
${spineItems}
  </spine>
  <guide>
    <reference type="cover" title="Cover" href="text/cover.xhtml"/>
    <reference type="toc" title="Table of Contents" href="text/toc.xhtml"/>
    <reference type="text" title="Start" href="text/intro.xhtml"/>
  </guide>
</package>`;

  zip.file("OEBPS/content.opf", opf);

  return zip.generateAsync({
    type: "blob",
    mimeType: "application/epub+zip",
    compression: "DEFLATE",
    compressionOptions: { level: 9 },
  });
}
