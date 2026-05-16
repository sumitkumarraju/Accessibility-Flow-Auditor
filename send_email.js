const report = `
Subject: Bug Fix Report: Layer Reordering in Adobe Express Add-on

Hi,

I have identified and fixed a bug in the accessibility auditing add-on.

Bug Found:
In the \`src/sandbox/code.js\` file, the \`reorderNodes\` function was using \`children.moveAfter(node, prevNode)\` to reorder layers. However, in the Adobe Express Document SDK, collections like \`RestrictedItemList\` (such as \`node.children\`) do not support \`moveAfter\`, causing it to fail silently (due to the try-catch block).

Fix Applied:
I replaced the unsupported \`moveAfter\` call with \`insertAfter\`, which is the correct method in the Adobe Express SDK to reorder elements. I also added an inline comment clarifying that the environment uses \`insertAfter\` to prevent any future confusion with environments like Figma.

Best regards,
Jules
`;

console.log(report);