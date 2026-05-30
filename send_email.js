const report = `
BUG REPORT:
Bug found: The Adobe Express Document SDK does not support 'moveAfter' in collection objects like node.children. The code incorrectly called 'children.moveAfter(node, prevNode);'.

FIX APPLIED:
The fix replaces 'moveAfter' with 'insertAfter', changing the code to 'children.insertAfter(node, prevNode);' and including an inline comment to explain the difference from Figma.
`;

console.log("Mock Email Sent:");
console.log(report);
