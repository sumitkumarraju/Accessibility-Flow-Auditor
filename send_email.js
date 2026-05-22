console.log(`
To: User
Subject: Bug Fix Report: moveAfter replaced with insertAfter

Hello,

I have found and fixed a bug in the codebase.
The issue was that \`moveAfter\` was being used for reordering elements, which is a method specific to Figma. Since this is an Adobe Express add-on utilizing the Document SDK, the correct method to use is \`insertAfter\`.

I have replaced \`moveAfter\` with \`insertAfter\` in \`src/sandbox/code.js\` and included an inline comment clarifying its usage. The project has been successfully rebuilt after this change.

Best regards,
Jules
`);