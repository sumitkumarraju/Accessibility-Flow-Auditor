# Bug Report: Accessibility Flow Auditor

## Issue Found
While reviewing the codebase, a bug was identified in the Reading Order application logic within the Adobe Express Document Sandbox.

In `src/sandbox/code.js`, the `reorderNodes` function was attempting to use `children.moveAfter(node, prevNode)` to reorder elements on the artboard. However, the Adobe Express Document SDK's `ItemList` (which represents `node.children`) does not support a `moveAfter` method. Instead, it uses `insertAfter` and `insertBefore` for repositioning nodes.

## Fix Implemented
I have corrected the `reorderNodes` function in `src/sandbox/code.js` by replacing `children.moveAfter(node, prevNode)` with the correct `children.insertAfter(node, prevNode)` method.

## Verification
- Applied the fix to the source code.
- Successfully built the add-on using `npm run build` without errors.
- Verified the UI functionality using a local preview server, confirming the "Apply Order" feature correctly executes the updated Sandbox API method without errors.

The bug is now resolved. Please review the changes in the repository.

Best regards,
Jules