require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const connectDB = require('./config/db');
const User     = require('./models/User');
const Vehicle  = require('./models/Vehicle');
const Settings = require('./models/Settings');

const app = express();

// Connect to MongoDB
connectDB();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// Routes
app.use('/api/auth',     require('./routes/auth'));
app.use('/api/vehicles', require('./routes/vehicles'));
app.use('/api/rentals',  require('./routes/rentals'));
app.use('/api/messages', require('./routes/messages'));
app.use('/api/reviews',  require('./routes/reviews'));
app.use('/api/users',    require('./routes/users'));
app.use('/api/settings', require('./routes/settings'));

// Serve frontend for any non-API route
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Seed admin + sample data
const seedDB = async () => {
  try {
    // 1. Clean up legacy demo users (requested)
    const demoEmails = [
      'admin@rental.com', 'manager@rental.com', 'shopkeeper@rental.com', 
      'accountant@rental.com', 'customer@rental.com'
    ];
    await User.deleteMany({ email: { $in: demoEmails } });

    // 2. Ensure Tharindu is admin and reset password to Aa@1234 (requested)
    const adminEmail = 'tharindujananuvan@gmail.com';
    let admin = await User.findOne({ email: adminEmail });
    if (!admin) {
      await User.create({
        name: 'Tharindu',
        email: adminEmail,
        password: 'Aa@1234',
        role: 'admin',
        phone: '+1-123-4567'
      });
      console.log('✅ Admin Tharindu seeded');
    } else {
      // If user exists, reset password once to resolve 'invalid credentials'
      admin.password = 'Aa@1234';
      await admin.save();
      console.log('✅ Admin credentials updated');
    }

    const vehicleCount = await Vehicle.countDocuments();
    if (vehicleCount === 0) {
      const adminAcc = await User.findOne({ email: adminEmail });
      await Vehicle.insertMany([
        {
          name: 'Toyota Camry 2023', type: 'car', brand: 'Toyota', model: 'Camry',
          year: 2023, plate: 'ABC-1234', pricePerDay: 85, status: 'available',
          color: 'Pearl White', seats: 5, fuel: 'hybrid', transmission: 'automatic',
          description: 'Comfortable mid-size sedan with excellent fuel economy.',
          imageUrl: 'https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?w=600',
          addedBy: adminAcc._id
        },
        {
          name: 'Ford F-150 2022', type: 'truck', brand: 'Ford', model: 'F-150',
          year: 2022, plate: 'TRK-5678', pricePerDay: 120, status: 'available',
          color: 'Midnight Blue', seats: 5, fuel: 'petrol', transmission: 'automatic',
          description: 'Heavy-duty pickup truck perfect for cargo and adventures.',
          imageUrl: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600',
          addedBy: adminAcc._id
        },
        {
          name: 'Honda CBR 600', type: 'motorcycle', brand: 'Honda', model: 'CBR 600',
          year: 2022, plate: 'MBK-9012', pricePerDay: 45, status: 'available',
          color: 'Racing Red', seats: 2, fuel: 'petrol', transmission: 'manual',
          description: 'Sporty motorcycle for thrill-seekers and city commuters.',
          imageUrl: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?w=600',
          addedBy: adminAcc._id
        },
        {
          name: 'Mercedes Sprinter Van', type: 'van', brand: 'Mercedes', model: 'Sprinter',
          year: 2023, plate: 'VAN-3456', pricePerDay: 150, status: 'available',
          color: 'Arctic Silver', seats: 9, fuel: 'diesel', transmission: 'automatic',
          description: 'Spacious cargo van ideal for business deliveries and groups.',
          imageUrl: 'https://images.unsplash.com/photo-1544636331-e26879cd4d9b?w=600',
          isLuxury: true, addedBy: adminAcc._id
        },
        {
          name: 'BMW X5 2023', type: 'suv', brand: 'BMW', model: 'X5',
          year: 2023, plate: 'SUV-7890', pricePerDay: 200, status: 'available',
          color: 'Carbon Black', seats: 7, fuel: 'petrol', transmission: 'automatic',
          description: 'Luxury SUV with cutting-edge technology and premium comfort.',
          imageUrl: 'https://images.unsplash.com/photo-1555215695-3004980ad54e?w=600',
          isLuxury: true, addedBy: adminAcc._id
        },
        {
          name: 'Volvo FH16 Truck', type: 'truck', brand: 'Volvo', model: 'FH16',
          year: 2021, plate: 'HVY-2468', pricePerDay: 300, status: 'maintenance',
          color: 'Steel Grey', seats: 2, fuel: 'diesel', transmission: 'automatic',
          description: 'Heavy commercial truck for large-scale freight transport.',
          imageUrl: 'https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?w=600',
          isLuxury: true, addedBy: adminAcc._id
        }
      ]);
      // Seed default settings
      await Settings.getSettings();
      console.log('✅ Default settings seeded');
      console.log('✅ Sample vehicles seeded');
    }
  } catch (err) {
    console.error('Seed error:', err.message);
  }
};


const PORT = process.env.PORT || 5000;
app.listen(PORT, async () => {
  console.log(`\n🚀 Server running on http://localhost:${PORT}`);
  await seedDB();
});
