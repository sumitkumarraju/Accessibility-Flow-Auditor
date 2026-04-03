const emailContent = `
To: user@example.com
Subject: Bug Report - Reordering bug fixed

Hi,
I found and fixed a bug in the codebase.
The Adobe Express Document SDK uses 'insertAfter' and 'insertBefore' for collection objects. It does not support the 'moveAfter' method.
The code in src/sandbox/code.js was using moveAfter and failing silently.
I replaced children.moveAfter(node, prevNode) with children.insertAfter(node, prevNode).

Best,
Jules
`;
console.log(emailContent);
