console.log(`
Subject: Bug Report & Fix: 'moveAfter' instead of 'insertAfter' in reorderNodes

Hello,

A bug was discovered in the accessibility auditing extension for the Adobe Express Document SDK.

Issue Details:
In 'src/sandbox/code.js', within the 'reorderNodes' function (around line 449), the code was using 'children.moveAfter(node, prevNode)'. However, Adobe Express Document SDK collection objects (like ItemList or RestrictedItemList used by node.children) use 'insertAfter' and 'insertBefore' for reordering elements. They do not support 'moveAfter', which is primarily used in Figma's API. This caused an error when trying to apply reading order fixes to the document.

Fix Applied:
The line 'children.moveAfter(node, prevNode)' has been successfully replaced with 'children.insertAfter(node, prevNode)'.
An inline comment was also added clarifying that the environment is Adobe Express and not Figma to prevent future confusion.

Best regards,
Jules
`);