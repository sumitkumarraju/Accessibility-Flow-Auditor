// send_email.js
// Mock script to log email report
console.log("----------------------------------------");
console.log("Email Subject: Adobe Express Document SDK Audit Fix");
console.log("----------------------------------------");
console.log("Hello,");
console.log("");
console.log("A bug was found in the accessibility-flow-auditor repository:");
console.log("In src/sandbox/code.js, the `reorderNodes` function was using `children.moveAfter(node, prevNode)`.");
console.log("However, the Adobe Express Document SDK uses `children.insertAfter(node, prevNode)` for collection objects.");
console.log("Because of this, `moveAfter` caused reordering to silently fail (or throw a caught error).");
console.log("");
console.log("The fix applied was:");
console.log("- Replaced `children.moveAfter(node, prevNode)` with `children.insertAfter(node, prevNode)`.");
console.log("- Added an inline comment explaining that `insertAfter` is the correct method for the Adobe Express SDK environment, as opposed to `moveAfter` (used in Figma).");
console.log("");
console.log("The code has been built successfully and the bug should now be resolved.");
console.log("Best regards,");
console.log("Jules");
console.log("----------------------------------------");