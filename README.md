# Le Baobab

Le Baobab is a fictional Senegalese restaurant in Dakar. Guests can browse six menu items, filter by category and request a table for up to six people. Customers can check the status of their requests and cancel upcoming bookings. A restaurant administrator reviews all requests and can confirm or decline them.

The original project used HTML, CSS and JavaScript to simulate a booking. This version stores it in MySQL. The homepage and menu use the same dish records, so a price change appears on both pages.

## Technology

- **React and Vite** render the pages, forms, category filters and mobile navigation.
- **Node.js and Express** serve the compiled frontend and the JSON API at the same address.
- **Sequelize** maps JavaScript models to MySQL tables using the mysql2 driver.
- **Node crypto** hashes passwords with scrypt and a random salt. The browser receives an HttpOnly session cookie. The database stores a hash of the session token and its expiry time.

## Run locally

Use Node.js 24, npm and a running MySQL 8 server. Open the folder containing this README and package.json.

1. In the MySQL client, create the database once.

   ```sql
   CREATE DATABASE IF NOT EXISTS le_baobab CHARACTER SET utf8mb4;
   ```

2. In a PowerShell terminal, copy the environment template.

   ```powershell
   Copy-Item .env.example .env
   ```

   On macOS or Linux, use `cp .env.example .env`. Edit **.env** using your local DB_USER and DB_PASSWORD. Check DB_HOST, DB_NAME and DB_PORT. Use an account that can create tables and indexes, manage foreign keys, read and write records in this database. Keep credentials private.

3. In the same project folder, run these commands.

   ```sh
   npm ci
   npm run build
   npm start
   ```

4. Open [Le Baobab](http://localhost:3000). Leave this terminal running. At startup, Sequelize creates any missing tables and seeds missing dishes and service times. Existing bookings are kept.

After editing React code, repeat `npm run build` and refresh. For live frontend development, keep the Express server on port 3000 and run `npm run dev` in another terminal. Open the Vite URL printed in that terminal. The development proxy forwards /api to Express. Restart Express after server changes.

## Try both roles

1. Use **Book a table → Create an account** to register a customer. Pick a future time and submit a request. Its initial status is **pending**.
2. Open a private browser window. Register a second account that you control. Keep both windows open.
3. In a second terminal in the same folder, grant the second account admin access using its actual email.

   ```sh
   npm run admin -- manager@example.com
   ```

4. Refresh the second window. Open **Admin** and confirm the request. Back in the first window, open **My bookings → Refresh** to see **confirmed**.
5. Cancel the booking in the first window. Refresh **Admin** and check that the booking is **cancelled** and the seats are available again.

Registration always creates a customer. There is no public route to grant administrator access and no default admin password. Only promote accounts you created and control. Email ownership is not verified.

## Business rules

Each service starts at 12:00, 13:00, 14:00, 19:00, 20:00 or 21:00 in Dakar (UTC). The demonstration capacity is 12 guests per time and date. Each slot is independent. The app counts seats, without assigning physical tables or modelling how long a meal lasts.

- A customer can have one active booking per date and time, with 1–6 guests.
- Pending and confirmed reservations count towards capacity. Declining or cancelling frees those seats.
- The server locks the selected time row inside a transaction before checking bookings and saving a request. Concurrent submissions cannot reserve the same last seats twice.
- The server checks ownership or the admin role before reading or modifying bookings. Past bookings cannot be changed.
- Refresh the list to see another user's changes. The app does not send email or SMS.

## Files and data model

| File | Responsibility |
| --- | --- |
| client/main.jsx | Navigation, current account and page selection |
| client/Menu.jsx | Homepage, specialties and dish filters |
| client/Account.jsx | Registration and sign-in forms |
| client/Booking.jsx | Availability, booking form, customer list and admin actions |
| client/api.js | Requests to Express and data loading |
| server/index.js | Start the database and web server |
| server/app.js | Route registration, static files and errors |
| server/database.js | Sequelize models, relationships and starter data |
| server/auth.js | Passwords, sessions, customer and admin checks |
| server/reservations.js | Date availability, capacity checks, booking creation and updates |
| server/rules.js | Booking validation and status transitions |
| server/admin.js | Local command to grant admin access |

A **User** can have multiple **Sessions** and **Reservations**. Each **Reservation** belongs to one user by userId and one **Slot** by time. Its date identifies the service day. **Dish** stores names, descriptions, categories and prices in whole FCFA.

## API

All write requests use JSON. The frontend sends its session cookie automatically.

| Method and route | Who can use it | Purpose |
| --- | --- | --- |
| GET /api/health | Public | Check database connectivity |
| GET /api/menu | Public | Read the menu |
| GET /api/availability?date=YYYY-MM-DD | Public | Read remaining seats |
| POST /api/auth/register | Public | Submit name, email and password |
| POST /api/auth/login | Public | Submit email and password |
| GET /api/auth/me | Public | Return the current profile or null |
| POST /api/auth/logout | Session holder | Invalidate the session |
| GET /api/reservations | Signed-in user | List own bookings |
| POST /api/reservations | Signed-in user | Submit date, time and guests |
| PATCH /api/reservations/:id | Owner | Set status to cancelled |
| GET /api/admin/reservations | Admin | List all bookings and contact details |
| PATCH /api/admin/reservations/:id | Admin | Confirm, decline or cancel a booking |

## Tests

Run `npm test` for four rule tests without MySQL. For the four API tests, create a **separate empty local database** with `CREATE DATABASE le_baobab_test CHARACTER SET utf8mb4;` and give the configured local user access to it. Run `npm run test:db`. This suite always targets le_baobab_test. It creates test accounts and removes their reservations and accounts afterwards. Use a local development environment.

## Publish with GitHub and Render

The same Render web service can host the React build and the Express API. Use a separate persistent MySQL database reachable from that service.

1. Create a GitHub repository and put this project's contents at the root. Check the file list before pushing. Keep .env, credentials, node_modules and dist out of Git. Include .env.example and package-lock.json.
2. In Render, create a **Web Service** connected to the GitHub repository. Choose Node, build command `npm ci && npm run build`, start command `npm start` and health check path `/api/health`.
3. Configure NODE_VERSION=24, NODE_ENV=production and the hosted DB_HOST, DB_PORT, DB_NAME, DB_USER and DB_PASSWORD. Use DB_SSL=true for a hosted TLS connection. If the provider uses a private CA, provide its PEM as DB_SSL_CA, with line breaks or literal \n sequences. Leave PORT to Render. The database must already exist. Do not use localhost for the hosted database.
4. Visit the HTTPS service URL and verify /api/health and /api/menu. Register a manager account you control. Run the admin command from an authorized terminal connected to the same database. Reload the page and test both roles.
5. Add the verified public URL to this README. Submit the repository link and the working website link.

[Render Node guide](https://render.com/docs/deploy-node-express-app) · [Environment variables](https://render.com/docs/configure-environment-variables)

## Credits

The photo and menu are from the original Le Baobab student project. The interface uses Fraunces and DM Sans through Fontsource, plus Lucide icons. This is a classroom demonstration for a fictional restaurant. Use sample data for demonstrations.
