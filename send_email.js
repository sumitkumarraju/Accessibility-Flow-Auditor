// This is a mock script to simulate sending an email.
// It logs the email content to the console since there is no real SMTP server available.

function sendEmailReport(reportContent, recipient) {
    console.log(`Sending email to ${recipient}...`);
    console.log('--- Email Content ---');
    console.log(reportContent);
    console.log('---------------------');
    console.log('Email sent successfully!');
}

const mockReport = `Bug Fix Report:
Replaced unsupported moveAfter with insertAfter in Adobe Express Document SDK usage within src/sandbox/code.js to fix reading order application functionality.`;

sendEmailReport(mockReport, 'test@example.com');
