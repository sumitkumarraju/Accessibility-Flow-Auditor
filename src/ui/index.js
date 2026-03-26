import addOnUISdk from "https://new.express.adobe.com/static/add-on-sdk/sdk.js";

// ─── State ──────────────────────────────────────────────────────────
let auditData = null;
let contrastIssues = [];
let currentPage = 0;
let aiEnabled = false;
let sandboxProxy = null;
let isSpeaking = false;

// ─── Alt-text generation (Path A: no AI) ────────────────────────────
function suggestAltText(imageNode, pageIdx, imageIndex) {
    if (imageNode.storedAlt) {
        return { text: imageNode.storedAlt, source: "Stored (AddOnData)" };
    }
    if (imageNode.name && imageNode.name.length > 0 && imageNode.name.length < 125) {
        return { text: imageNode.name, source: "Layer name" };
    }
    if (imageNode.bounds) {
        const area = imageNode.bounds.width * imageNode.bounds.height;
        if (area < 10000) {
            return { text: "Decorative image", source: "Size heuristic (small)" };
        }
    }
    return {
        text: `Content image ${imageIndex + 1} on page ${pageIdx + 1} — describe manually`,
        source: "Placeholder"
    };
}

// ─── AI alt-text (Path B) ───────────────────────────────────────────
async function fetchAiAltText(imageNode, contextText) {
    const url = document.getElementById("aiUrl").value;
    if (!url) return null;
    try {
        const resp = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                imageId: imageNode.id,
                imageName: imageNode.name,
                context: contextText
            })
        });
        if (!resp.ok) return null;
        const data = await resp.json();
        return data.description ? { text: data.description, source: "AI Generated" } : null;
    } catch (_) {
        return null;
    }
}

// ─── Screen reader simulation ───────────────────────────────────────
function buildReadout(pageData) {
    if (!pageData) return "";
    const parts = [`Page ${pageData.pageIdx + 1}: ${pageData.pageName}.`];

    const imgAltMap = {};
    pageData.imageNodes.forEach(img => {
        const textarea = document.querySelector(`textarea[data-node-id="${img.id}"]`);
        imgAltMap[img.id] = textarea ? textarea.value : (img.storedAlt || img.name || "unlabeled image");
    });

    const allByY = [
        ...pageData.readingOrder.map(t => ({ type: "text", y: t.bounds?.y || 0, content: t.text })),
        ...pageData.imageNodes.map(img => ({ type: "image", y: img.bounds?.y || 0, id: img.id }))
    ].sort((a, b) => a.y - b.y);

    for (const item of allByY) {
        if (item.type === "text" && item.content) {
            parts.push(item.content);
        } else if (item.type === "image") {
            const alt = imgAltMap[item.id];
            if (alt && alt !== "Decorative image") {
                parts.push(`Image: ${alt}`);
            }
        }
    }

    return parts.join(". ");
}

function speakText(text, rate) {
    return new Promise(resolve => {
        if (!window.speechSynthesis) { resolve(); return; }
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = rate;
        utterance.onend = resolve;
        utterance.onerror = resolve;
        window.speechSynthesis.speak(utterance);
        isSpeaking = true;
    });
}

// ─── WCAG score recalculation (client side after contrast) ──────────
function recalcWCAGScore() {
    if (!auditData) return 0;
    const allTraps = auditData.pages.flatMap(p => p.traps);
    const totalImages = auditData.summary.totalImageNodes;
    const imagesWithAlt = auditData.summary.imagesWithAlt || 0;

    let score = 100;
    score -= allTraps.filter(t => t.severity === "high").length * 10;
    score -= allTraps.filter(t => t.severity === "medium").length * 5;
    score -= allTraps.filter(t => t.severity === "low").length * 2;
    score -= contrastIssues.length * 8;
    if (totalImages > 0) {
        score -= Math.round((1 - imagesWithAlt / totalImages) * 20);
    }
    return Math.max(0, Math.min(100, score));
}

// ─── Report export ──────────────────────────────────────────────────
function exportCSV() {
    if (!auditData) return;
    const rows = [["Page", "Issue Type", "Severity", "Details", "Node ID"]];

    for (const page of auditData.pages) {
        for (const trap of page.traps) {
            rows.push([
                page.pageName,
                trap.type,
                trap.severity || "",
                trap.message || `${trap.textName || ""} / ${trap.imageName || ""}`,
                trap.textId || trap.imageId || ""
            ]);
        }
        // Alt text entries
        for (const img of page.imageNodes) {
            const textarea = document.querySelector(`textarea[data-node-id="${img.id}"]`);
            const alt = textarea ? textarea.value : (img.storedAlt || "");
            rows.push([
                page.pageName,
                "altText",
                alt ? "ok" : "missing",
                alt || "(none)",
                img.id
            ]);
        }
        // Reading order
        page.readingOrder.forEach((t, idx) => {
            rows.push([
                page.pageName,
                "readingOrder",
                "info",
                `${idx + 1}: ${(t.text || t.name || "").substring(0, 80)}`,
                t.id
            ]);
        });
    }
    for (const ci of contrastIssues) {
        rows.push([
            `Page ${ci.pageIdx + 1}`,
            "contrastFail",
            "high",
            `${ci.nodeName}: ratio ${ci.currentRatio}:1 (need 4.5:1)`,
            ci.nodeId
        ]);
    }

    // WCAG Score row
    rows.push(["OVERALL", "wcagScore", "", `${recalcWCAGScore()}/100`, ""]);

    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    downloadFile("accessibility-audit.csv", csv, "text/csv");
}

async function exportPDF() {
    if (!auditData) return;
    setStatus("Generating PDF...");
    try {
        const { jsPDF } = await import("https://esm.sh/jspdf@2.5.2");
        const doc = new jsPDF();
        let y = 20;

        const score = recalcWCAGScore();

        // Title
        doc.setFontSize(18);
        doc.text("WCAG 2.2 Accessibility Audit", 20, y); y += 10;
        doc.setFontSize(10);
        doc.text(`Generated: ${new Date().toLocaleString()}`, 20, y); y += 8;

        // Summary
        doc.setFontSize(12);
        doc.text(`WCAG Score: ${score}/100`, 20, y); y += 7;
        doc.text(`Total Pages: ${auditData.summary.totalPages}`, 20, y); y += 7;
        doc.text(`Total Issues: ${auditData.summary.totalIssues + contrastIssues.length}`, 20, y); y += 7;
        doc.text(`Text Elements: ${auditData.summary.totalTextNodes}`, 20, y); y += 7;
        doc.text(`Images: ${auditData.summary.totalImageNodes} (${auditData.summary.imagesWithAlt || 0} with alt text)`, 20, y); y += 12;

        for (const page of auditData.pages) {
            if (y > 240) { doc.addPage(); y = 20; }
            doc.setFontSize(14);
            doc.text(page.pageName, 20, y); y += 8;
            doc.setFontSize(10);

            // Issues
            if (page.traps.length === 0) {
                doc.text("  No accessibility traps found.", 20, y); y += 6;
            }
            for (const trap of page.traps) {
                if (y > 270) { doc.addPage(); y = 20; }
                const detail = trap.message || `${trap.type}: ${trap.textName || ""} / ${trap.imageName || ""}`;
                doc.text(`  [${trap.severity || "info"}] ${detail}`, 20, y); y += 6;
            }

            // Reading order
            if (page.readingOrder.length > 0) {
                y += 3;
                if (y > 260) { doc.addPage(); y = 20; }
                doc.setFontSize(11);
                doc.text("  Reading Order:", 20, y); y += 6;
                doc.setFontSize(9);
                for (let ri = 0; ri < page.readingOrder.length; ri++) {
                    if (y > 270) { doc.addPage(); y = 20; }
                    const t = page.readingOrder[ri];
                    doc.text(`    ${ri + 1}. ${(t.text || t.name || "").substring(0, 70)}`, 20, y); y += 5;
                }
            }

            // Alt text
            if (page.imageNodes.length > 0) {
                y += 3;
                if (y > 260) { doc.addPage(); y = 20; }
                doc.setFontSize(11);
                doc.text("  Image Alt Text:", 20, y); y += 6;
                doc.setFontSize(9);
                for (const img of page.imageNodes) {
                    if (y > 270) { doc.addPage(); y = 20; }
                    const textarea = document.querySelector(`textarea[data-node-id="${img.id}"]`);
                    const alt = textarea ? textarea.value : (img.storedAlt || "(none)");
                    doc.text(`    ${img.name || img.id}: ${alt.substring(0, 70)}`, 20, y); y += 5;
                }
            }

            y += 6;
        }

        // Contrast section
        if (contrastIssues.length > 0) {
            if (y > 240) { doc.addPage(); y = 20; }
            doc.setFontSize(14);
            doc.text("Contrast Issues", 20, y); y += 8;
            doc.setFontSize(10);
            for (const ci of contrastIssues) {
                if (y > 270) { doc.addPage(); y = 20; }
                doc.text(`  ${ci.nodeName}: ratio ${ci.currentRatio}:1 (need 4.5:1)`, 20, y); y += 6;
            }
        }

        doc.save("accessibility-audit.pdf");
        setStatus("PDF exported.");
    } catch (err) {
        setStatus("PDF export failed: " + err.message);
    }
}

function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// ─── UI rendering ───────────────────────────────────────────────────
function setStatus(msg) {
    document.getElementById("statusBar").textContent = msg;
}

function renderSummary() {
    if (!auditData) return;
    const s = auditData.summary;
    const totalIssues = s.totalIssues + contrastIssues.length;
    const score = recalcWCAGScore();
    const scoreClass = score >= 80 ? "ok" : "issues";

    document.getElementById("summaryGrid").innerHTML = `
        <div class="stat">
            <div class="stat-value">${s.totalPages}</div>
            <div class="stat-label">Pages</div>
        </div>
        <div class="stat">
            <div class="stat-value ${totalIssues > 0 ? 'issues' : 'ok'}">${totalIssues}</div>
            <div class="stat-label">Issues</div>
        </div>
        <div class="stat">
            <div class="stat-value">${s.totalTextNodes}</div>
            <div class="stat-label">Text Nodes</div>
        </div>
        <div class="stat">
            <div class="stat-value">${s.totalImageNodes}</div>
            <div class="stat-label">Images</div>
        </div>
        <div class="stat" style="grid-column: span 2;">
            <div class="stat-value ${scoreClass}">${score}/100</div>
            <div class="stat-label">WCAG Score</div>
        </div>
    `;
    document.getElementById("summaryCard").style.display = "";
}

function renderPageTabs() {
    if (!auditData || auditData.pages.length <= 1) {
        document.getElementById("pageTabs").style.display = "none";
        return;
    }
    const container = document.getElementById("pageTabs");
    container.style.display = "flex";
    container.innerHTML = auditData.pages.map((p, i) =>
        `<div class="page-tab ${i === currentPage ? 'active' : ''}" data-page="${i}">${p.pageName}</div>`
    ).join("");
    container.querySelectorAll(".page-tab").forEach(tab => {
        tab.addEventListener("click", async () => {
            currentPage = parseInt(tab.dataset.page);
            renderPageTabs();
            await renderPageContent();
        });
    });
}

async function renderPageContent() {
    if (!auditData || !auditData.pages[currentPage]) return;
    renderIssues(auditData.pages[currentPage]);
    renderReadingOrder(auditData.pages[currentPage]);
    await renderAltText(auditData.pages[currentPage]);
}

function renderIssues(pageData) {
    const list = document.getElementById("issueList");
    const allIssues = [...pageData.traps, ...contrastIssues.filter(c => c.pageIdx === pageData.pageIdx)];
    document.getElementById("issueCount").textContent = allIssues.length;

    if (allIssues.length === 0) {
        list.innerHTML = `<div class="empty-state"><div class="icon">&#10003;</div>No issues on this page</div>`;
    } else {
        list.innerHTML = allIssues.map(issue => {
            const severity = issue.severity || "info";
            const type = issue.type || "contrastFail";
            let detail = issue.message || "";
            if (!detail) {
                if (type === "imageBlocksText") {
                    detail = `"${issue.textName || "text"}" overlapped by "${issue.imageName || "image"}" (${issue.overlapPercent}%)`;
                } else if (type === "contrastFail") {
                    detail = `${issue.nodeName}: ratio ${issue.currentRatio}:1 (need 4.5:1)`;
                } else {
                    detail = `${issue.textName || issue.imageName || issue.nodeId || "element"}`;
                }
            }
            return `<div class="issue ${severity}">
                <div class="issue-type">${type.replace(/([A-Z])/g, " $1").trim()}</div>
                <div class="issue-detail">${detail}</div>
            </div>`;
        }).join("");
    }
    document.getElementById("issuesCard").style.display = "";
}

function renderReadingOrder(pageData) {
    const list = document.getElementById("readingOrderList");
    if (pageData.readingOrder.length === 0) {
        list.innerHTML = `<div class="empty-state">No text elements</div>`;
    } else {
        list.innerHTML = pageData.readingOrder.map((item, i) =>
            `<div class="reading-item" draggable="true" data-node-id="${item.id}" data-idx="${i}">
                <span class="drag-handle">&#9776;</span>
                <span class="order-num">${i + 1}</span>
                <span class="text-preview">${escapeHtml((item.text || item.name || "Empty").substring(0, 60))}</span>
            </div>`
        ).join("");
        initDragDrop();
    }
    document.getElementById("readingCard").style.display = "";
    document.getElementById("applyOrder").disabled = false;
}

async function renderAltText(pageData) {
    const list = document.getElementById("altTextList");
    document.getElementById("altTextCount").textContent = pageData.imageNodes.length;

    if (pageData.imageNodes.length === 0) {
        list.innerHTML = `<div class="empty-state">No images on this page</div>`;
        document.getElementById("altTextCard").style.display = "";
        document.getElementById("saveAllAlt").disabled = true;
        return;
    }

    const contextText = pageData.readingOrder.map(t => t.text || "").filter(Boolean).join(" ");

    const items = [];
    for (let i = 0; i < pageData.imageNodes.length; i++) {
        const img = pageData.imageNodes[i];
        let suggestion;

        if (aiEnabled) {
            setStatus(`Generating AI alt-text for image ${i + 1}/${pageData.imageNodes.length}...`);
            suggestion = await fetchAiAltText(img, contextText);
            if (!suggestion) {
                suggestion = suggestAltText(img, pageData.pageIdx, i);
                suggestion.source += " (AI unavailable)";
            }
        } else {
            suggestion = suggestAltText(img, pageData.pageIdx, i);
        }

        items.push(`<div class="alt-text-item">
            <label>${escapeHtml(img.name || `Image ${i + 1}`)}</label>
            <textarea data-node-id="${img.id}" rows="2">${escapeHtml(suggestion.text)}</textarea>
            <div class="source">Source: ${escapeHtml(suggestion.source)}</div>
        </div>`);
    }

    list.innerHTML = items.join("");
    document.getElementById("altTextCard").style.display = "";
    document.getElementById("saveAllAlt").disabled = false;
    if (aiEnabled) setStatus("AI alt-text generation complete.");
}

function renderContrast() {
    const list = document.getElementById("contrastList");
    document.getElementById("contrastCount").textContent = contrastIssues.length;

    if (contrastIssues.length === 0) {
        list.innerHTML = `<div class="empty-state"><div class="icon">&#10003;</div>All text meets WCAG AA contrast</div>`;
    } else {
        list.innerHTML = contrastIssues.map(ci => {
            const c = ci.currentColor || {};
            const s = ci.suggestedColor || {};
            const currentHex = rgbToHex(c.red, c.green, c.blue);
            const suggestedHex = rgbToHex(s.red, s.green, s.blue);
            return `<div class="contrast-item">
                <div class="color-swatch" style="background:${currentHex};" title="Current: ${currentHex}"></div>
                <div class="contrast-info">
                    <div>${escapeHtml(ci.nodeName || ci.nodeId)}</div>
                    <div class="contrast-ratio fail">${ci.currentRatio}:1</div>
                </div>
                <div class="color-swatch" style="background:${suggestedHex};" title="Suggested: ${suggestedHex}"></div>
            </div>`;
        }).join("");
    }
    document.getElementById("contrastCard").style.display = "";
    document.getElementById("fixAllContrast").disabled = contrastIssues.length === 0;
}

function rgbToHex(r, g, b) {
    if (r === undefined) return "#000";
    const toHex = v => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0");
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function escapeHtml(str) {
    return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// ─── Drag and drop for reading order ────────────────────────────────
function initDragDrop() {
    const list = document.getElementById("readingOrderList");
    let dragItem = null;

    list.querySelectorAll(".reading-item").forEach(item => {
        item.addEventListener("dragstart", e => {
            dragItem = item;
            item.style.opacity = "0.4";
            e.dataTransfer.effectAllowed = "move";
        });
        item.addEventListener("dragend", () => {
            item.style.opacity = "1";
            dragItem = null;
            list.querySelectorAll(".reading-item").forEach((el, i) => {
                el.querySelector(".order-num").textContent = i + 1;
            });
        });
        item.addEventListener("dragover", e => {
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
        });
        item.addEventListener("drop", e => {
            e.preventDefault();
            if (dragItem && dragItem !== item) {
                const allItems = [...list.querySelectorAll(".reading-item")];
                const dragIdx = allItems.indexOf(dragItem);
                const dropIdx = allItems.indexOf(item);
                if (dragIdx < dropIdx) {
                    list.insertBefore(dragItem, item.nextSibling);
                } else {
                    list.insertBefore(dragItem, item);
                }
            }
        });
    });
}

// ─── Collapsible cards ──────────────────────────────────────────────
function initCardToggles() {
    document.querySelectorAll(".card-header[data-toggle]").forEach(header => {
        header.addEventListener("click", () => {
            const target = header.dataset.toggle;
            const body = document.getElementById(target + "Body");
            if (body) {
                body.classList.toggle("collapsed");
                header.classList.toggle("collapsed");
            }
        });
    });
}

// ─── Main initialization ────────────────────────────────────────────
addOnUISdk.ready.then(async () => {
    console.log("Accessibility Flow Auditor ready.");
    const { runtime } = addOnUISdk.instance;
    sandboxProxy = await runtime.apiProxy("documentSandbox");

    const runBtn = document.getElementById("runAudit");
    runBtn.disabled = false;

    initCardToggles();

    // AI toggle
    document.getElementById("aiToggle").addEventListener("click", function () {
        aiEnabled = !aiEnabled;
        this.classList.toggle("active", aiEnabled);
        document.getElementById("aiSettings").style.display = aiEnabled ? "" : "none";
        document.getElementById("modeBadge").textContent = aiEnabled ? "Path B" : "Path A";
    });

    // Run audit
    runBtn.addEventListener("click", async () => {
        setStatus("Auditing document...");
        runBtn.disabled = true;
        try {
            auditData = await sandboxProxy.parseDocumentFlow();
            contrastIssues = await sandboxProxy.auditContrast();

            // Update WCAG score with contrast issues included
            auditData.summary.wcagScore = recalcWCAGScore();

            currentPage = 0;
            renderSummary();
            renderPageTabs();
            await renderPageContent();
            renderContrast();
            document.getElementById("exportCard").style.display = "";
            document.getElementById("readerCard").style.display = "";
            setStatus(`Audit complete: ${auditData.summary.totalIssues + contrastIssues.length} issues | WCAG Score: ${recalcWCAGScore()}/100`);
        } catch (err) {
            setStatus("Audit failed: " + err.message);
            console.error(err);
        }
        runBtn.disabled = false;
    });

    // Apply reading order
    document.getElementById("applyOrder").addEventListener("click", async () => {
        const items = document.querySelectorAll("#readingOrderList .reading-item");
        const orderedIds = [...items].map(el => el.dataset.nodeId);
        setStatus("Applying reading order...");
        try {
            await sandboxProxy.reorderNodes(currentPage, orderedIds);
            setStatus("Reading order applied.");
        } catch (err) {
            setStatus("Reorder failed: " + err.message);
        }
    });

    // Save all alt text
    document.getElementById("saveAllAlt").addEventListener("click", async () => {
        const textareas = document.querySelectorAll("#altTextList textarea[data-node-id]");
        let saved = 0;
        for (const ta of textareas) {
            try {
                await sandboxProxy.saveAltText(ta.dataset.nodeId, ta.value);
                saved++;
            } catch (_) {}
        }
        setStatus(`Saved alt text for ${saved} image(s).`);
    });

    // Fix all contrast
    document.getElementById("fixAllContrast").addEventListener("click", async () => {
        if (contrastIssues.length === 0) return;
        setStatus("Fixing contrast...");
        try {
            const result = await sandboxProxy.fixContrast(contrastIssues);
            setStatus(`Fixed contrast on ${result.fixed} element(s).`);
            contrastIssues = await sandboxProxy.auditContrast();
            renderContrast();
            renderSummary();
            await renderPageContent();
        } catch (err) {
            setStatus("Contrast fix failed: " + err.message);
        }
    });

    // Screen reader controls
    document.getElementById("playBtn").addEventListener("click", async () => {
        if (!auditData || !auditData.pages[currentPage]) return;
        const text = buildReadout(auditData.pages[currentPage]);
        const rate = parseFloat(document.getElementById("speedSelect").value);
        document.getElementById("playBtn").disabled = true;
        document.getElementById("pauseBtn").disabled = false;
        document.getElementById("stopBtn").disabled = false;
        document.getElementById("readerStatus").textContent = "Speaking...";
        await speakText(text, rate);
        isSpeaking = false;
        document.getElementById("playBtn").disabled = false;
        document.getElementById("pauseBtn").disabled = true;
        document.getElementById("stopBtn").disabled = true;
        document.getElementById("readerStatus").textContent = "Playback complete.";
    });

    document.getElementById("pauseBtn").addEventListener("click", () => {
        if (window.speechSynthesis) {
            if (window.speechSynthesis.paused) {
                window.speechSynthesis.resume();
                document.getElementById("readerStatus").textContent = "Speaking...";
            } else {
                window.speechSynthesis.pause();
                document.getElementById("readerStatus").textContent = "Paused.";
            }
        }
    });

    document.getElementById("stopBtn").addEventListener("click", () => {
        if (window.speechSynthesis) window.speechSynthesis.cancel();
        isSpeaking = false;
        document.getElementById("playBtn").disabled = false;
        document.getElementById("pauseBtn").disabled = true;
        document.getElementById("stopBtn").disabled = true;
        document.getElementById("readerStatus").textContent = "Stopped.";
    });

    // Export
    function exportEmail() {
        if (!auditData) return;

        const score = recalcWCAGScore();
        const totalIssues = auditData.summary.totalIssues + contrastIssues.length;

        let body = `WCAG 2.2 Accessibility Audit Report\n\n`;
        body += `WCAG Score: ${score}/100\n`;
        body += `Total Pages: ${auditData.summary.totalPages}\n`;
        body += `Total Issues: ${totalIssues}\n`;
        body += `Text Elements: ${auditData.summary.totalTextNodes}\n`;
        body += `Images: ${auditData.summary.totalImageNodes} (${auditData.summary.imagesWithAlt || 0} with alt text)\n\n`;

        for (const page of auditData.pages) {
            body += `--- ${page.pageName} ---\n`;
            if (page.traps.length === 0) {
                body += `No accessibility traps found.\n`;
            } else {
                for (const trap of page.traps) {
                    const detail = trap.message || `${trap.type}: ${trap.textName || ""} / ${trap.imageName || ""}`;
                    body += `[${trap.severity || "info"}] ${detail}\n`;
                }
            }
            body += `\n`;
        }

        if (contrastIssues.length > 0) {
            body += `--- Contrast Issues ---\n`;
            for (const ci of contrastIssues) {
                body += `${ci.nodeName}: ratio ${ci.currentRatio}:1 (need 4.5:1)\n`;
            }
        }

        const subject = encodeURIComponent("Accessibility Audit Report");
        const mailtoLink = `mailto:?subject=${subject}&body=${encodeURIComponent(body)}`;

        // Create an invisible anchor to trigger the mailto link
        const a = document.createElement("a");
        a.href = mailtoLink;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);

        setStatus("Email client opened.");
    }

    document.getElementById("exportPdf").addEventListener("click", exportPDF);
    document.getElementById("exportCsv").addEventListener("click", () => {
        exportCSV();
        setStatus("CSV exported.");
    });
    document.getElementById("exportEmail").addEventListener("click", exportEmail);
});
