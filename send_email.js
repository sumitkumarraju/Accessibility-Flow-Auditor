const report = `
Email Report: Bug Fix - moveAfter to insertAfter
------------------------------------------------
Found an issue where \`moveAfter\` was being used in \`reorderNodes\` in \`src/sandbox/code.js\`.
However, the Adobe Express Document SDK uses \`insertAfter\` and \`insertBefore\` for its collections.
Fixed the bug by changing \`children.moveAfter(node, prevNode)\` to \`children.insertAfter(node, prevNode)\`.
Code successfully compiles and the fix restores reordering functionality correctly.
`;
console.log(report);
