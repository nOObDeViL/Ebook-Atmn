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

export async function generateEpub(book: Book): Promise<Blob> {
  const zip = new JSZip();
  const bookId = uuidv4();
  const year = new Date().getFullYear();
  const authorName = book.author || "AI eBook Creator";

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

  const chapterIds = book.chapters.map((_, i) => `chapter${i + 1}`);
  const allSections = [
    { id: "intro", title: "Introduction", content: book.introduction.content, image: book.introduction.image },
    ...book.chapters.map((ch, i) => ({
      id: chapterIds[i],
      title: ch.title,
      content: ch.content,
      image: ch.image,
    })),
    { id: "conclusion", title: "Conclusion", content: book.conclusion.content, image: book.conclusion.image },
  ];

  const chapterCss = `
body { font-family: Georgia, serif; font-size: 1em; line-height: 1.7; margin: 0; padding: 0; color: #1a1a1a; background: #fff; }
h1 { font-size: 2em; font-weight: bold; margin: 1.5em 0 0.5em; color: #111; }
h2 { font-size: 1.5em; font-weight: bold; margin: 1.2em 0 0.4em; color: #222; }
p { margin: 0 0 1em; text-indent: 1.5em; }
p:first-of-type { text-indent: 0; }
img { max-width: 100%; height: auto; display: block; margin: 1.5em auto; border-radius: 4px; }
.chapter-header { border-bottom: 2px solid #ddd; padding-bottom: 0.5em; margin-bottom: 1em; }`;

  zip.file("OEBPS/styles/main.css", chapterCss);

  const imageManifestItems: string[] = [];
  const imageSpineItems: string[] = [];

  if (book.coverImage) {
    const imgBytes = base64ToBytes(book.coverImage);
    zip.file("OEBPS/images/cover.jpg", imgBytes);
    imageManifestItems.push(
      `    <item id="cover-image" href="images/cover.jpg" media-type="image/jpeg" properties="cover-image"/>`
    );
  }

  for (const section of allSections) {
    if (section.image) {
      const imgBytes = base64ToBytes(section.image);
      zip.file(`OEBPS/images/${section.id}.jpg`, imgBytes);
      imageManifestItems.push(
        `    <item id="img-${section.id}" href="images/${section.id}.jpg" media-type="image/jpeg"/>`
      );
    }
  }

  for (const section of allSections) {
    const imgTag = section.image
      ? `\n    <img src="../images/${section.id}.jpg" alt="${escapeXml(section.title)}"/>`
      : "";
    const html = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${book.language || "en"}">
<head>
  <meta charset="UTF-8"/>
  <title>${escapeXml(section.title)}</title>
  <link rel="stylesheet" type="text/css" href="../styles/main.css"/>
</head>
<body>
  <h2 class="chapter-header">${escapeXml(section.title)}</h2>${imgTag}
    ${paragraphsToHtml(section.content)}
</body>
</html>`;
    zip.file(`OEBPS/text/${section.id}.xhtml`, html);
  }

  const coverPageHtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${book.language || "en"}">
<head>
  <meta charset="UTF-8"/>
  <title>${escapeXml(book.title)}</title>
  <style>body{margin:0;padding:0;text-align:center;} img{max-width:100%;height:auto;}</style>
</head>
<body>
  ${book.coverImage ? '<img src="../images/cover.jpg" alt="Cover"/>' : ""}
  <h1>${escapeXml(book.title)}</h1>
  <p><em>by ${escapeXml(authorName)}</em></p>
  <p>${escapeXml(book.description || "")}</p>
</body>
</html>`;
  zip.file("OEBPS/text/cover.xhtml", coverPageHtml);

  const sectionManifestItems = allSections
    .map((s) => `    <item id="${s.id}" href="text/${s.id}.xhtml" media-type="application/xhtml+xml"/>`)
    .join("\n");

  const spineItems = ["cover", ...allSections.map((s) => s.id)]
    .map((id) => `    <itemref idref="${id}"/>`)
    .join("\n");

  const coverManifest = book.coverImage
    ? `    <item id="cover" href="text/cover.xhtml" media-type="application/xhtml+xml"/>`
    : `    <item id="cover" href="text/cover.xhtml" media-type="application/xhtml+xml"/>`;

  const opf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="bookid" version="3.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:opf="http://www.idpf.org/2007/opf">
    <dc:identifier id="bookid">urn:uuid:${bookId}</dc:identifier>
    <dc:title>${escapeXml(book.title)}</dc:title>
    <dc:creator>${escapeXml(authorName)}</dc:creator>
    <dc:language>${book.language || "en"}</dc:language>
    <dc:description>${escapeXml(book.description || "")}</dc:description>
    <dc:date>${year}</dc:date>
    <dc:rights>Copyright © ${year} ${escapeXml(authorName)}. All rights reserved.</dc:rights>
    <meta property="dcterms:modified">${new Date().toISOString().split(".")[0]}Z</meta>
  </metadata>
  <manifest>
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="css" href="styles/main.css" media-type="text/css"/>
${coverManifest}
${sectionManifestItems}
${imageManifestItems.join("\n")}
  </manifest>
  <spine toc="ncx">
${spineItems}
  </spine>
</package>`;

  zip.file("OEBPS/content.opf", opf);

  const navPoints = allSections
    .map(
      (s, i) => `    <navPoint id="nav-${s.id}" playOrder="${i + 2}">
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
${navPoints}
  </navMap>
</ncx>`;

  zip.file("OEBPS/toc.ncx", ncx);

  const navDoc = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${book.language || "en"}">
<head><meta charset="UTF-8"/><title>Table of Contents</title></head>
<body>
  <nav epub:type="toc">
    <h1>Table of Contents</h1>
    <ol>
      <li><a href="text/cover.xhtml">Cover</a></li>
      ${allSections.map((s) => `<li><a href="text/${s.id}.xhtml">${escapeXml(s.title)}</a></li>`).join("\n      ")}
    </ol>
  </nav>
</body>
</html>`;

  zip.file("OEBPS/nav.xhtml", navDoc);

  return zip.generateAsync({
    type: "blob",
    mimeType: "application/epub+zip",
    compression: "DEFLATE",
    compressionOptions: { level: 9 },
  });
}
