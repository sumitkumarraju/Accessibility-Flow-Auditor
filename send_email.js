console.log("Bug Report: `moveAfter` Bug Fixed in Accessibility Flow Auditor");
console.log("===============================================================");
console.log("Issue:");
console.log("The Adobe Express Document SDK does not support `moveAfter` for collection objects like `ItemList`. The codebase was incorrectly using `children.moveAfter(node, prevNode);` when reordering nodes.");
console.log();
console.log("Resolution:");
console.log("In `src/sandbox/code.js`, we replaced `children.moveAfter(node, prevNode);` with `children.insertAfter(node, prevNode);`. An inline comment was added to clarify that Adobe Express Document SDK uses `insertAfter` and `insertBefore` instead of `moveAfter`.");
console.log();
console.log("Status: Fixed & verified.");
