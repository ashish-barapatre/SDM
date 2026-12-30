# AB Laptops — Technology. Performance. Innovation.

Full-stack Laptop E-Commerce Platform built with **HTML, Tailwind CSS, JavaScript, Node.js, Express.js, SQLite (dev) / PostgreSQL (prod)**, and **Vercel** serverless support.

## Quick Start (Local Development)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the server (automatically initializes & seeds SQLite at `./data/ab_laptops.sqlite`):
   ```bash
   npm start
   ```
3. Open `http://localhost:3000` in your browser.

### Default Credentials
- **Admin Portal (`/admin`)**: `admin@gmail.com` / `admin@123`
- **Demo Customer (`/account`)**: `alex@example.com` / `User@123`

## Production Deployment (Vercel)

Set the following environment variables in Vercel Project Settings:
- `DATABASE_URL`: Neon or Supabase PostgreSQL connection string
- `JWT_SECRET`: Strong random secret string
- `NODE_ENV`: `production`
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`: For persistent laptop image uploads
