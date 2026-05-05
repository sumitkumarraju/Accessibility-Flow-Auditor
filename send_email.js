console.log(`
=========================================
EMAIL REPORT
=========================================
To: User
Subject: Bug Fix Report: Adobe Express Document SDK Reordering Method

Hello,

During a code review, an issue was discovered in \`src/sandbox/code.js\` related to layer reordering. The code incorrectly used the \`moveAfter\` method on the \`children\` collection.

Bug found:
- The \`reorderNodes\` function in \`src/sandbox/code.js\` used \`children.moveAfter(node, prevNode)\`.
- However, the Adobe Express Document SDK (specifically for objects like \`ItemList\` or \`RestrictedItemList\`) uses \`insertAfter\` and \`insertBefore\`, and it does not support \`moveAfter\` (which is used in Figma).

Fix applied:
- Replaced \`children.moveAfter(node, prevNode)\` with \`children.insertAfter(node, prevNode)\`.
- Added inline comments to clarify that Adobe Express Document SDK uses \`insertAfter\`.

The code has been tested, verified, and updated accordingly.

Best regards,
A11y Flow Auditor Automated Service
=========================================
`);