const emailContent = {
    to: "admin@example.com",
    subject: "Bug Fix Report: Reordering Bug in Document Sandbox",
    body: `Hello,

The reordering bug in the Accessibility Flow Auditor add-on has been successfully fixed.

Details:
- Issue: The reorder feature was failing due to the usage of \`moveAfter()\` on collection objects in \`src/sandbox/code.js\`.
- Fix: The Adobe Express Document SDK supports \`insertAfter()\` and \`insertBefore()\` for collection objects like \`ItemList\`. The unsupported \`moveAfter()\` method was replaced with \`insertAfter()\` in the sandbox code.

The issue has been resolved.

Best regards,
Automated Assistant`
};

console.log("Mock Email Sent!");
console.log("To:", emailContent.to);
console.log("Subject:", emailContent.subject);
console.log("Body:");
console.log(emailContent.body);
