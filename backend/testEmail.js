require("dotenv").config();

const transporter = require("./mailer");

async function testEmail() {
  try {
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: process.env.EMAIL_USER,
      subject: "Code2Explore Email Test",
      text: "Congratulations! Your Code2Explore email system is working successfully.",
    });

    console.log("Test Email Sent Successfully!");
  } catch (error) {
    console.error("Email Error:", error.message);
  }
}

testEmail();
