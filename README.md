# Online Tutor Finder System

A comprehensive online platform that connects students with qualified tutors across India based on location, subject, language, and qualification requirements.

## Features

### For Students
- **Advanced Search**: Find tutors by city, area, subject, language, and qualification
- **Tutor Profiles**: Detailed profiles with ratings, reviews, and teaching experience
- **Flexible Payment**: Pay in installments with percentage-based completion tracking
- **Booking System**: Schedule sessions with preferred tutors
- **Progress Tracking**: Monitor course completion and payment status

### For Teachers
- **Profile Management**: Create detailed profiles with qualifications and experience
- **Availability Calendar**: Set teaching schedules and availability
- **Payment Tracking**: Monitor earnings and payment history
- **Student Management**: Track enrolled students and their progress

### System Features
- **Multi-language Support**: Support for major Indian languages
- **Location-based Search**: Find tutors by city and area
- **Qualification Matching**: Match students with appropriately qualified teachers
- **Secure Payment System**: Integrated payment gateway with installment support
- **Real-time Communication**: Chat and video call integration
- **Rating & Review System**: Transparent feedback mechanism

## Tech Stack

- **Frontend**: React.js with Material-UI
- **Backend**: Node.js with Express.js
- **Database**: MongoDB with Mongoose ODM
- **Payment**: Razorpay integration
- **Authentication**: JWT tokens
- **Real-time**: Socket.io
- **File Upload**: Multer for document handling

## Installation

### Prerequisites

- Node.js (v16 or higher)
- MongoDB (v4.4 or higher)
- npm or yarn package manager

### Quick Start

#### Windows
```bash
# Run the installation script
install.bat
```

#### Unix/Linux/macOS
```bash
# Make the script executable
chmod +x install.sh

# Run the installation script
./install.sh
```

### Manual Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd tutor-finder-system
   ```

2. **Install dependencies**
   ```bash
   # Install root dependencies
   npm install
   
   # Install server dependencies
   cd server && npm install && cd ..
   
   # Install client dependencies
   cd client && npm install && cd ..
   ```

3. **Set up environment variables**
   ```bash
   # Copy the example environment file
   cp server/env.example server/.env
   
   # Edit the .env file with your configuration
   # See Environment Variables section below
   ```

4. **Start MongoDB**
   ```bash
   # Start MongoDB service
   # On Windows: Start MongoDB service from Services
   # On macOS: brew services start mongodb-community
   # On Linux: sudo systemctl start mongod
   ```

5. **Start the development servers**
   ```bash
   npm run dev
   ```

6. **Access the application**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:5000
   - API Health Check: http://localhost:5000/api/health

### Environment Variables

Create a `.env` file in the `server` directory with the following variables:

```env
# Server Configuration
PORT=5000
NODE_ENV=development

# MongoDB Configuration
MONGODB_URI=mongodb://localhost:27017/tutor_finder

# JWT Configuration
JWT_SECRET=your_super_secret_jwt_key_here
JWT_EXPIRE=7d

# Razorpay Configuration (for payments)
RAZORPAY_KEY_ID=your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_secret_key

# Email Configuration (optional)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password

# Cloudinary Configuration (optional, for file uploads)
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# CORS
CORS_ORIGIN=http://localhost:3000
```

### Database Setup

1. **Install MongoDB** (if not already installed)
   - [MongoDB Installation Guide](https://docs.mongodb.com/manual/installation/)

2. **Create database**
   ```bash
   # Connect to MongoDB
   mongosh
   
   # Create and use the database
   use tutor_finder
   ```

3. **Optional: Seed data**
   ```bash
   # The application will create necessary collections automatically
   # You can add sample data manually or create a seed script
   ```

## Project Structure

```
tutor-finder-system/
├── client/                 # React frontend
├── server/                 # Node.js backend
├── docs/                   # Documentation
└── README.md
```

## API Endpoints

### Authentication
- POST /api/auth/register
- POST /api/auth/login
- POST /api/auth/logout

### Tutors
- GET /api/tutors
- GET /api/tutors/:id
- POST /api/tutors
- PUT /api/tutors/:id

### Students
- GET /api/students
- GET /api/students/:id
- POST /api/students
- PUT /api/students/:id

### Bookings
- GET /api/bookings
- POST /api/bookings
- PUT /api/bookings/:id

### Payments
- POST /api/payments/create
- POST /api/payments/verify
- GET /api/payments/history

## Development

### Available Scripts

- `npm run dev` - Start both frontend and backend in development mode
- `npm run server` - Start only the backend server
- `npm run client` - Start only the frontend development server
- `npm run build` - Build the frontend for production
- `npm run install-all` - Install dependencies for all packages

### Code Structure

```
tutor-finder-system/
├── client/                 # React frontend
│   ├── public/            # Static files
│   ├── src/               # Source code
│   │   ├── components/    # Reusable components
│   │   ├── contexts/      # React contexts
│   │   ├── pages/         # Page components
│   │   ├── utils/         # Utility functions
│   │   └── App.js         # Main app component
│   └── package.json
├── server/                # Node.js backend
│   ├── models/           # Database models
│   ├── routes/           # API routes
│   ├── middleware/       # Custom middleware
│   ├── utils/            # Utility functions
│   └── index.js          # Server entry point
└── README.md
```

### API Documentation

The API follows RESTful conventions and includes the following main endpoints:

#### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user profile
- `PUT /api/auth/profile` - Update user profile

#### Tutors
- `GET /api/tutors` - Get all tutors with filters
- `GET /api/tutors/:id` - Get specific tutor
- `POST /api/tutors` - Create tutor profile
- `PUT /api/tutors/:id` - Update tutor profile

#### Search
- `GET /api/search/tutors` - Search tutors with filters
- `GET /api/search/subjects` - Get popular subjects
- `GET /api/search/cities` - Get popular cities
- `GET /api/search/nearby` - Find nearby tutors

#### Bookings
- `GET /api/bookings` - Get user bookings
- `POST /api/bookings` - Create new booking
- `PUT /api/bookings/:id/status` - Update booking status

#### Payments
- `POST /api/payments/create-order` - Create payment order
- `POST /api/payments/verify` - Verify payment
- `GET /api/payments/history` - Get payment history

### Database Schema

The application uses MongoDB with the following main collections:

- **users** - User authentication and basic info
- **tutors** - Tutor profiles and qualifications
- **students** - Student profiles and preferences
- **bookings** - Session bookings and payments
- **reviews** - Tutor reviews and ratings

### Security Features

- JWT-based authentication
- Password hashing with bcrypt
- Input validation and sanitization
- Rate limiting
- CORS protection
- Helmet.js security headers

### Payment Integration

The system integrates with Razorpay for payment processing:

- Secure payment gateway
- Installment payment support
- Payment verification
- Refund handling
- Transaction history

## Deployment

### Backend Deployment

1. **Environment Setup**
   ```bash
   # Set production environment variables
   NODE_ENV=production
   MONGODB_URI=your_production_mongodb_uri
   JWT_SECRET=your_production_jwt_secret
   ```

2. **Build and Deploy**
   ```bash
   # Install dependencies
   npm install --production
   
   # Start the server
   npm start
   ```

### Frontend Deployment

1. **Build the application**
   ```bash
   cd client
   npm run build
   ```

2. **Deploy to hosting service**
   - Netlify, Vercel, or any static hosting service
   - Update API base URL in production

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Code Style

- Use ESLint and Prettier for code formatting
- Follow React best practices
- Write meaningful commit messages
- Add tests for new features

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Support

For support and questions:

- Email: support@tutorfinder.com
- Documentation: [API Docs](docs/api.md)
- Issues: [GitHub Issues](https://github.com/your-repo/issues)
