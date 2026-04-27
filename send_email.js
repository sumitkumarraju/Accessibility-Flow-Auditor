const emailReport = `
To: admin@example.com
Subject: Bug Report - accessibility-flow-auditor

Hello,

I found a bug in the \`accessibility-flow-auditor\` project and fixed it.

Bug Description:
In \`src/sandbox/code.js\` within the \`reorderNodes\` function, the code was attempting to use \`children.moveAfter(node, prevNode)\` to reorder elements. However, in the Adobe Express Document SDK, collection objects like \`ItemList\` or \`RestrictedItemList\` (such as \`node.children\`) use \`insertAfter\` and \`insertBefore\` for reordering elements; they do not support \`moveAfter\` (which is used in Figma).

Fix Applied:
I replaced \`children.moveAfter(node, prevNode)\` with \`children.insertAfter(node, prevNode)\` and added an inline comment explaining that Adobe Express Document SDK uses \`insertAfter\` to prevent confusion.

The fix has been tested and building the project is successful.

Best regards,
Jules
`;

console.log("Mock Email Sent:");
console.log("-----------------");
console.log(emailReport);
