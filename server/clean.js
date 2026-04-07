// server/clean.js
require('dotenv').config({ path: __dirname + '/../.env' });
const mongoose = require('mongoose');
const User = require('./models/User');

mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(async () => {
    console.log('Connected to DB. Prepping new admin...');
    await User.deleteMany({ email: 'jay@rental.com' });
    
    let admin = await User.findOne({ email: 'tharindujananuvan@gmail.com' });
    if (!admin) {
      await User.create({
        name: 'Tharindu',
        email: 'tharindujananuvan@gmail.com',
        password: 'Aa@1234',
        role: 'admin',
        phone: '+1-123-4567'
      });
      console.log('Seeded new admin tharindujananuvan@gmail.com');
    }
    process.exit(0);
  })
  .catch(err => { console.error(err); process.exit(1); });
