// server/test_email.js
require('dotenv').config({ path: __dirname + '/../.env' });
const mongoose = require('mongoose');
const Vehicle = require('./models/Vehicle');
const sendEmail = require('./utils/email');

mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(async () => {
    try {
      console.log(`Verifying SMTP connection...`);
      const vehicle = await Vehicle.findOne();
      
      console.log(`Dispatching test email to ${process.env.SMTP_EMAIL}...`);
      await sendEmail({
         email: process.env.SMTP_EMAIL,
         subject: 'DriveEase: SMTP Configuration Successful! 🎉',
         message: `Hello,\n\nThis is an automated test from your DriveEase backend. Your Gmail SMTP integration is working flawlessly!\n\nWhen a rental for a vehicle like the ${vehicle.brand} ${vehicle.model} gets approved, the system will seamlessly dispatch real emails to your customers directly from this configuration.\n\nGreat job on Phase 6!`
      });
      console.log('✅ Test complete!');
      process.exit(0);
    } catch(e) {
      console.error(e);
      process.exit(1);
    }
  });
