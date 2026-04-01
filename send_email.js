const emailReport = `
To: admin@example.com
Subject: Bug Fix Report: Reorder Nodes in A11y Flow Auditor

Hi team,

I have identified and fixed a bug in the Accessibility Flow Auditor add-on.

**Issue**:
The \`reorderNodes\` function in \`src/sandbox/code.js\` was failing to reorder elements because it used \`children.moveAfter(node, prevNode)\`. In the Adobe Express Document SDK, collection objects like \`ItemList\` or \`RestrictedItemList\` (e.g., node.children) do not support the \`moveAfter\` method. Instead, they use \`insertAfter\` and \`insertBefore\` for reordering elements.

**Fix**:
I updated line 449 in \`src/sandbox/code.js\` to use \`children.insertAfter(node, prevNode)\` instead of \`children.moveAfter(node, prevNode)\`.

This change ensures that the drag-and-drop reading order feature correctly updates the document flow within the Adobe Express sandbox environment.

Best regards,
Jules
`;

console.log(emailReport);
