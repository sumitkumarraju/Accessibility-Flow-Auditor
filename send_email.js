const fs = require('fs');

const stdinBuffer = fs.readFileSync(0, 'utf-8');
console.log('Sending email...');
console.log('Content:');
console.log(stdinBuffer);
console.log('Email sent successfully!');
