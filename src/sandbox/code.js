import addOnSandboxSdk from "add-on-sdk-document-sandbox";
import { editor, colorUtils } from "express-document-sdk";

const { runtime } = addOnSandboxSdk.instance;

// ─── Geometry helpers ────────────────────────────────────────────────
function rectFromBounds(b) {
    return { left: b.x, top: b.y, right: b.x + b.width, bottom: b.y + b.height, ...b };
}

function boundsOverlap(a, b) {
    const ra = rectFromBounds(a);
    const rb = rectFromBounds(b);
    return !(ra.right < rb.left || ra.left > rb.right || ra.bottom < rb.top || ra.top > rb.bottom);
}

function overlapArea(a, b) {
    const ra = rectFromBounds(a);
    const rb = rectFromBounds(b);
    const dx = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
    const dy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
    return dx > 0 && dy > 0 ? dx * dy : 0;
}

// ─── Node classification ────────────────────────────────────────────
function isTextNode(node) {
    const t = (node.type || "").toLowerCase();
    return t === "standalonetext" || t === "threadedtext" || t === "text";
}

function isImageNode(node) {
    const t = (node.type || "").toLowerCase();
    return t === "mediacontainer" || t === "imagerectangle";
}

function isContainerNode(node) {
    const t = (node.type || "").toLowerCase();
    return t === "group" || t === "artboard";
}

// ─── Recursive child collection ─────────────────────────────────────
function collectNodes(container, textNodes, imageNodes, allNodes, depth = 0) {
    let children;
    try {
        if (container.children) {
            children = container.children;
        } else if (container.allChildren) {
            children = container.allChildren;
        }
    } catch (_) {
        return;
    }
    if (!children) return;

    for (const node of children) {
        const info = {
            id: node.id,
            name: node.name || "",
            type: node.type,
            depth,
            _node: node
        };

        try {
            info.bounds = node.boundsInParent
                ? { x: node.boundsInParent.x, y: node.boundsInParent.y, width: node.boundsInParent.width, height: node.boundsInParent.height }
                : null;
        } catch (_) {
            info.bounds = null;
        }

        if (isTextNode(node)) {
            let text = "";
            try {
                if (node.fullContent && node.fullContent.text) {
                    text = node.fullContent.text;
                }
            } catch (_) {}
            info.text = text;

            let fillColor = null;
            try {
                if (node.fill && node.fill.color) {
                    fillColor = {
                        red: node.fill.color.red,
                        green: node.fill.color.green,
                        blue: node.fill.color.blue,
                        alpha: node.fill.color.alpha
                    };
                }
            } catch (_) {}
            info.fillColor = fillColor;

            textNodes.push(info);
        } else if (isImageNode(node)) {
            let storedAlt = null;
            try {
                storedAlt = node.addOnData.get("altText") || null;
            } catch (_) {}
            info.storedAlt = storedAlt;
            imageNodes.push(info);
        }

        allNodes.push(info);

        if (isContainerNode(node)) {
            collectNodes(node, textNodes, imageNodes, allNodes, depth + 1);
        }
    }
}

// ─── Contrast utilities (WCAG 2.2 relative luminance) ───────────────
function sRGBtoLinear(c) {
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function relativeLuminance(r, g, b) {
    return 0.2126 * sRGBtoLinear(r) + 0.7152 * sRGBtoLinear(g) + 0.0722 * sRGBtoLinear(b);
}

function contrastRatio(rgb1, rgb2) {
    const l1 = relativeLuminance(rgb1.red, rgb1.green, rgb1.blue);
    const l2 = relativeLuminance(rgb2.red, rgb2.green, rgb2.blue);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
}

function adjustForContrast(fgRgb, bgRgb, targetRatio) {
    const bgLum = relativeLuminance(bgRgb.red, bgRgb.green, bgRgb.blue);
    const fgLum = relativeLuminance(fgRgb.red, fgRgb.green, fgRgb.blue);

    // Determine direction: push fg AWAY from bg to increase contrast
    // If fg is lighter than bg, make fg even lighter
    // If fg is darker than bg, make fg even darker
    const fgIsLighter = fgLum >= bgLum;

    let adjusted = { ...fgRgb };
    for (let step = 0; step < 80; step++) {
        const ratio = contrastRatio(adjusted, bgRgb);
        if (ratio >= targetRatio) break;

        if (fgIsLighter) {
            // Push lighter: increase RGB values toward 1
            adjusted = {
                red: Math.min(1, adjusted.red + (1 - adjusted.red) * 0.08),
                green: Math.min(1, adjusted.green + (1 - adjusted.green) * 0.08),
                blue: Math.min(1, adjusted.blue + (1 - adjusted.blue) * 0.08),
                alpha: adjusted.alpha || 1
            };
            // If we hit white and still not enough contrast, flip to dark
            const adjLum = relativeLuminance(adjusted.red, adjusted.green, adjusted.blue);
            if (adjLum > 0.95 && contrastRatio(adjusted, bgRgb) < targetRatio) {
                adjusted = { red: 0, green: 0, blue: 0, alpha: adjusted.alpha || 1 };
                break;
            }
        } else {
            // Push darker: decrease RGB values toward 0
            adjusted = {
                red: Math.max(0, adjusted.red * 0.88),
                green: Math.max(0, adjusted.green * 0.88),
                blue: Math.max(0, adjusted.blue * 0.88),
                alpha: adjusted.alpha || 1
            };
        }
    }
    return adjusted;
}

// ─── Reading order heuristics ───────────────────────────────────────
function computeReadingOrder(textNodes) {
    if (!textNodes.length) return [];
    const sorted = [...textNodes].filter(n => n.bounds);
    sorted.sort((a, b) => {
        const rowA = Math.round(a.bounds.y / 20);
        const rowB = Math.round(b.bounds.y / 20);
        if (rowA !== rowB) return rowA - rowB;
        return a.bounds.x - b.bounds.x;
    });
    return sorted;
}

// ─── Trap detection ─────────────────────────────────────────────────
function detectTraps(textNodes, imageNodes) {
    const traps = [];

    textNodes.forEach(t => {
        if (!t.bounds) return;
        imageNodes.forEach(img => {
            if (!img.bounds) return;
            if (boundsOverlap(t.bounds, img.bounds)) {
                const area = overlapArea(t.bounds, img.bounds);
                const textArea = t.bounds.width * t.bounds.height;
                const severity = textArea > 0 ? Math.min(1, area / textArea) : 0;
                traps.push({
                    type: "imageBlocksText",
                    severity: severity > 0.5 ? "high" : severity > 0.2 ? "medium" : "low",
                    textId: t.id,
                    textName: t.name,
                    imageId: img.id,
                    imageName: img.name,
                    overlapPercent: Math.round(severity * 100)
                });
            }
        });
    });

    const ordered = computeReadingOrder(textNodes);
    for (let i = 1; i < ordered.length; i++) {
        const prev = ordered[i - 1];
        const curr = ordered[i];
        if (!prev.bounds || !curr.bounds) continue;
        const gap = curr.bounds.y - (prev.bounds.y + prev.bounds.height);
        if (gap < -30) {
            traps.push({
                type: "readingOrderAnomaly",
                severity: "medium",
                textId: curr.id,
                textName: curr.name,
                message: `Text "${curr.name || (curr.text || "").substring(0, 30)}" appears to break reading flow`
            });
        }
    }

    // Only flag images that have no stored alt-text
    imageNodes.forEach(img => {
        if (!img.storedAlt) {
            traps.push({
                type: "missingAltText",
                severity: "high",
                imageId: img.id,
                imageName: img.name,
                message: `Image "${img.name || img.id}" has no alt text`
            });
        }
    });

    return traps;
}

// ─── WCAG score calculation ─────────────────────────────────────────
function calculateWCAGScore(traps, contrastIssueCount, imageCount, imagesWithAlt) {
    if (imageCount === 0 && traps.length === 0 && contrastIssueCount === 0) return 100;

    let score = 100;
    const highCount = traps.filter(t => t.severity === "high").length;
    const mediumCount = traps.filter(t => t.severity === "medium").length;
    const lowCount = traps.filter(t => t.severity === "low").length;

    score -= highCount * 10;
    score -= mediumCount * 5;
    score -= lowCount * 2;
    score -= contrastIssueCount * 8;

    if (imageCount > 0) {
        const altCoverage = imagesWithAlt / imageCount;
        score -= Math.round((1 - altCoverage) * 20);
    }

    return Math.max(0, Math.min(100, score));
}

// ─── Recursive node finder (for fixContrast, saveAltText, etc.) ─────
function findNodeById(nodeId) {
    const root = editor.documentRoot;
    if (!root) return null;

    function search(container) {
        let children;
        try {
            children = container.children || container.allChildren;
        } catch (_) {
            return null;
        }
        if (!children) return null;
        for (const node of children) {
            if (node.id === nodeId) return node;
            if (isContainerNode(node)) {
                const found = search(node);
                if (found) return found;
            }
        }
        return null;
    }

    for (let i = 0; i < root.pages.length; i++) {
        const page = root.pages.item(i);
        if (!page) continue;
        for (const artboard of page.artboards) {
            if (artboard.id === nodeId) return artboard;
            const found = search(artboard);
            if (found) return found;
        }
    }
    return null;
}

// ─── Main API: Parse document flow ──────────────────────────────────
function parseDocumentFlow() {
    const root = editor.documentRoot;
    if (!root) return { pages: [], summary: { totalPages: 0, totalIssues: 0, wcagScore: 100 } };

    const pages = root.pages;
    const results = [];
    let totalIssues = 0;
    let totalImagesWithAlt = 0;

    for (let i = 0; i < pages.length; i++) {
        const page = pages.item(i);
        if (!page) continue;

        const textNodes = [];
        const imageNodes = [];
        const allNodes = [];

        for (const artboard of page.artboards) {
            collectNodes(artboard, textNodes, imageNodes, allNodes);
        }

        const readingOrder = computeReadingOrder(textNodes);
        const traps = detectTraps(textNodes, imageNodes);
        totalIssues += traps.length;

        const imagesWithAlt = imageNodes.filter(img => img.storedAlt).length;
        totalImagesWithAlt += imagesWithAlt;

        results.push({
            pageIdx: i,
            pageName: page.name || `Page ${i + 1}`,
            pageSize: { width: page.width, height: page.height },
            textNodes: textNodes.map(t => ({ id: t.id, name: t.name, text: t.text, bounds: t.bounds })),
            imageNodes: imageNodes.map(img => ({ id: img.id, name: img.name, bounds: img.bounds, storedAlt: img.storedAlt })),
            readingOrder: readingOrder.map(t => ({ id: t.id, name: t.name, text: t.text, bounds: t.bounds })),
            traps,
            nodeCount: allNodes.length
        });
    }

    const totalImages = results.reduce((s, p) => s + p.imageNodes.length, 0);

    return {
        pages: results,
        summary: {
            totalPages: results.length,
            totalIssues,
            totalTextNodes: results.reduce((s, p) => s + p.textNodes.length, 0),
            totalImageNodes: totalImages,
            imagesWithAlt: totalImagesWithAlt,
            wcagScore: calculateWCAGScore(
                results.flatMap(p => p.traps), 0, totalImages, totalImagesWithAlt
            )
        }
    };
}

// ─── Contrast audit (recursive) ─────────────────────────────────────
function auditContrast() {
    const root = editor.documentRoot;
    if (!root) return [];

    const issues = [];
    const defaultBg = { red: 1, green: 1, blue: 1 };

    for (let i = 0; i < root.pages.length; i++) {
        const page = root.pages.item(i);
        if (!page) continue;

        for (const artboard of page.artboards) {
            let artboardBg = defaultBg;
            try {
                if (artboard.fill && artboard.fill.color) {
                    artboardBg = {
                        red: artboard.fill.color.red,
                        green: artboard.fill.color.green,
                        blue: artboard.fill.color.blue
                    };
                }
            } catch (_) {}

            const textNodes = [];
            const imageNodes = [];
            const allNodes = [];
            collectNodes(artboard, textNodes, imageNodes, allNodes);

            for (const t of textNodes) {
                if (!t.fillColor) continue;
                try {
                    const ratio = contrastRatio(t.fillColor, artboardBg);
                    if (ratio < 4.5) {
                        const suggested = adjustForContrast(t.fillColor, artboardBg, 4.5);
                        issues.push({
                            pageIdx: i,
                            nodeId: t.id,
                            nodeName: t.name || (t.text || "").substring(0, 30) || t.id,
                            currentRatio: Math.round(ratio * 100) / 100,
                            requiredRatio: 4.5,
                            currentColor: t.fillColor,
                            suggestedColor: suggested
                        });
                    }
                } catch (_) {}
            }
        }
    }
    return issues;
}

// ─── Apply contrast fixes (recursive lookup) ────────────────────────
function fixContrast(fixes) {
    let fixed = 0;

    for (const fix of fixes) {
        try {
            const node = findNodeById(fix.nodeId);
            if (node && isTextNode(node)) {
                const newColor = colorUtils.fromRGB(
                    fix.suggestedColor.red,
                    fix.suggestedColor.green,
                    fix.suggestedColor.blue,
                    fix.suggestedColor.alpha || 1
                );
                node.fill = editor.makeColorFill(newColor);
                fixed++;
            }
        } catch (_) {}
    }
    return { fixed };
}

// ─── Reorder layers ─────────────────────────────────────────────────
function reorderNodes(pageIdx, orderedNodeIds) {
    const root = editor.documentRoot;
    if (!root) return { success: false };

    const page = root.pages.item(pageIdx);
    if (!page) return { success: false };

    for (const artboard of page.artboards) {
        const children = artboard.children;
        const nodes = children.toArray();
        const nodeMap = new Map(nodes.map(n => [n.id, n]));

        let prevNode = null;
        for (const id of orderedNodeIds) {
            const node = nodeMap.get(id);
            if (!node) continue;
            if (prevNode) {
                try {
                    // Note: Adobe Express Document SDK collection objects (like ItemList)
                    // use insertAfter and insertBefore for reordering elements.
                    // They do not support moveAfter (which is used in Figma).
                    children.insertAfter(node, prevNode);
                } catch (_) {}
            }
            prevNode = node;
        }
    }
    return { success: true };
}

// ─── Save alt text to AddOnData (recursive lookup) ──────────────────
function saveAltText(nodeId, altText) {
    try {
        const node = findNodeById(nodeId);
        if (node) {
            node.addOnData.set("altText", altText);
            return { success: true };
        }
    } catch (_) {}
    return { success: false };
}

// ─── Get stored alt text (recursive lookup) ─────────────────────────
function getAltText(nodeId) {
    try {
        const node = findNodeById(nodeId);
        if (node) {
            return node.addOnData.get("altText") || null;
        }
    } catch (_) {}
    return null;
}

// ─── Expose APIs ────────────────────────────────────────────────────
function start() {
    runtime.exposeApi({
        parseDocumentFlow,
        auditContrast,
        fixContrast,
        reorderNodes,
        saveAltText,
        getAltText
    });
}

start();
