// Mock script to send an email report

const emailReport = `
To: admin@example.com
Subject: Bug Report & Fix: Accessibility Flow Auditor

Hi Team,

I've successfully identified and fixed a bug in the Adobe Express Document SDK add-on (Accessibility Flow Auditor).

Bug Identified:
In the \`reorderNodes\` function (\`src/sandbox/code.js\`), the code was using \`children.moveAfter(node, prevNode)\`. The \`ItemList\` and \`RestrictedItemList\` collections in the Adobe Express Document SDK do not support the \`moveAfter\` method, which caused the reordering logic to fail or crash silently within the catch block.

Fix Applied:
I replaced \`children.moveAfter(node, prevNode);\` with \`children.insertAfter(node, prevNode);\`, which is the supported method in the SDK. This will correctly ensure nodes are ordered without throwing errors.

Best,
Jules
`;

console.log("SENDING MOCK EMAIL...");
console.log("-----------------------------------------");
console.log(emailReport);
console.log("-----------------------------------------");
console.log("EMAIL SENT SUCCESSFULLY.");
