// Mock email sending script

const emailContent = `
Subject: Accessibility Flow Auditor Bug Fix Report

Hello,

The following bug was found and successfully fixed in the Accessibility Flow Auditor add-on:

Issue:
In \`src/sandbox/code.js\`, the \`reorderNodes\` function was using \`children.moveAfter(node, prevNode)\` to reorder layers. However, the Adobe Express Document SDK collection objects (\`ItemList\` or \`RestrictedItemList\`) do not support \`moveAfter\`.

Fix:
Replaced the unsupported \`children.moveAfter(node, prevNode)\` with the correct method \`children.insertAfter(node, prevNode)\`. The codebase was built successfully.

If you have any questions or require further adjustments, please let me know.

Best regards,
Automated Assistant
`;

console.log("----- Mock Email Sent -----");
console.log(emailContent);
console.log("---------------------------");
