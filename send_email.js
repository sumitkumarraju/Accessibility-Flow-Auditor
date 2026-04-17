const report = `
Subject: Bug Fix Report: moveAfter method in Adobe Express Add-on

Hi,

I found a bug in the Accessibility Flow Auditor where it was using \`children.moveAfter(node, prevNode)\` inside \`reorderNodes\`.
However, according to the Adobe Express Document SDK, collection objects like ItemList or RestrictedItemList (e.g., node.children) do not support \`moveAfter\`. They instead use \`insertAfter\` and \`insertBefore\`.

I have updated the code to use \`children.insertAfter(node, prevNode)\` and left a clarifying comment to prevent future regressions.

Best,
Jules
`;

console.log("Mock Email Sent:");
console.log(report);
