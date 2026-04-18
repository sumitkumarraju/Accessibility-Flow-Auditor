const report = `
Email To: user@example.com
Subject: Accessibility Flow Auditor Bug Fix Report

Hello,

I have identified and fixed a bug in the Accessibility Flow Auditor add-on.

Bug Details:
- Location: src/sandbox/code.js
- Function: reorderNodes
- Issue: The code was using 'children.moveAfter(node, prevNode)' to reorder elements. However, the Adobe Express Document SDK collection objects (like ItemList) do not support 'moveAfter' (which is often a Figma convention). Instead, they use 'insertAfter' and 'insertBefore'.
- Impact: Attempting to apply a reading order via the UI would fail or silently catch an exception without successfully reordering the layers.

Fix Applied:
- Replaced 'children.moveAfter(node, prevNode)' with 'children.insertAfter(node, prevNode)'.
- Added an inline comment clarifying the SDK difference for future maintainers.

The fix has been successfully verified, and the project builds correctly.

Best regards,
Jules
`;

console.log(report);
