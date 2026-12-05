const nodemailer = require('nodemailer');

const sendEmail = async (options, subjectArg, textArg) => {
    try {
        if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
            console.log('Email credentials not set. Skipping email send.');
            return;
        }

        const transporter = nodemailer.createTransport({
            service: 'Gmail',
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS,
            }
        });

        let to, subject, text, html;
        if (typeof options === 'object') {
            to = options.email || options.to;
            subject = options.subject;
            text = options.text || (typeof options.message === 'string' ? options.message.replace(/<[^>]*>?/gm, '') : '');
            html = options.html || options.message;
        } else {
            to = options;
            subject = subjectArg;
            text = textArg;
            html = textArg;
        }

        const mailOptions = {
            from: process.env.EMAIL_USER,
            to,
            subject,
            text,
            html
        };

        await transporter.sendMail(mailOptions);
    } catch (error) {
        console.error('Error sending email:', error.message);
    }
};

module.exports = sendEmail;
module.exports.sendEmail = sendEmail;