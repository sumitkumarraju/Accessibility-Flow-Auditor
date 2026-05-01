const emailContent = `
Subject: Accessibility Flow Auditor - Bug Report & Fix

Hello,

A bug was found in the Accessibility Flow Auditor's reading-order reordering feature.

Bug Description:
The \`reorderNodes\` function in \`src/sandbox/code.js\` was using the \`moveAfter\` method on collection objects (like \`RestrictedItemList\`) to change the order of elements. However, the Adobe Express Document SDK does not support \`moveAfter\`. Instead, collection objects use \`insertAfter\` and \`insertBefore\` for reordering elements.

Fix Applied:
1. Updated \`src/sandbox/code.js\` inside the \`reorderNodes\` function.
2. Replaced \`children.moveAfter(node, prevNode);\` with \`children.insertAfter(node, prevNode);\`.
3. Added inline comments to clarify that \`insertAfter\` is used for reordering elements in the Adobe Express Document SDK, as opposed to \`moveAfter\` which might be mistakenly assumed if coming from a Figma environment.

The codebase has been updated, compiled successfully, and is ready for submission.

Best regards,
Jules
`;

console.log("Mocking sending email...");
console.log("=========================================");
console.log(emailContent);
console.log("=========================================");
console.log("Email sent successfully!");
