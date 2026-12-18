# Ledger — Personal Finance Tracker

Ledger is a full-stack personal finance tracker for managing income, expenses, and budgets. It provides a React web interface backed by a Spring Boot REST API and MongoDB Atlas.

## Technology Stack

- **Frontend:** React 18, Vite, and React Router
- **Backend:** Java 21, Spring Boot 3.4.5, Spring Security, and JWT authentication
- **Database:** MongoDB Atlas using Spring Data MongoDB
- **Build tools:** Maven 3.9+ and Node.js 18+

The frontend does not connect directly to MongoDB. All application data is read and written through the Spring Boot API.

## Features

| Feature | Description |
| --- | --- |
| Authentication | User registration, login, logout, and JWT-based sessions |
| Transaction management | Create, view, update, and delete income and expense transactions |
| Budget management | Create, view, update, and delete budgets |
| Reporting periods | View data by daily, weekly, monthly, or yearly periods |
| Financial summary | View income, expenses, category breakdowns, charts, and money left |
| User data separation | Transactions and budgets are associated with the signed-in user |

## API Endpoints

All endpoints are served by the Spring Boot backend under `/api`.

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/api/auth/register` | Register a user with name, email, and password |
| POST | `/api/auth/login` | Sign in and receive a JWT |
| GET | `/api/auth/me` | Get the current signed-in user (requires token) |
| GET | `/api/transactions?period=&type=&q=` | List and filter transactions |
| POST | `/api/transactions` | Create a transaction |
| PUT | `/api/transactions/{id}` | Update a transaction |
| DELETE | `/api/transactions/{id}` | Delete a transaction |
| GET | `/api/budgets` | List budgets, including spending progress |
| POST | `/api/budgets` | Create a budget |
| PUT | `/api/budgets/{id}` | Update a budget |
| DELETE | `/api/budgets/{id}` | Delete a budget |
| GET | `/api/summary?period=` | Get totals, category breakdowns, chart data, and money left |
| POST | `/api/demo/reset` | Reset the signed-in user's sample data |

Supported transaction summary periods are `all`, `daily`, `weekly`, `monthly`, and `yearly`.

## Run Locally

### Prerequisites

- Java 21
- Maven 3.9 or newer
- Node.js 18 or newer, with npm
- A MongoDB Atlas account and database

### 1. Configure MongoDB Atlas

1. Create a MongoDB deployment in MongoDB Atlas.
2. Create a database user with permission to read and write to the application database.
3. Add your current IP address to the Atlas Network Access allowlist.
4. Copy the connection string from Atlas.

The backend reads the MongoDB connection string from the `MONGODB_URI` environment variable. Replace the placeholders in the connection string with your own Atlas username, password, cluster address, and database name. Do not commit database credentials to GitHub.

### 2. Start the Backend

From the repository root, open a terminal and run:

```bash
cd backend
```

Set the environment variables before starting the application.

**Windows PowerShell:**

```powershell
$env:MONGODB_URI="mongodb+srv://<username>:<password>@<cluster-url>/<database-name>?retryWrites=true&w=majority"
$env:JWT_SECRET="replace-this-with-a-long-random-secret-at-least-32-characters"
mvn spring-boot:run
```

**macOS / Linux:**

```bash
export MONGODB_URI="mongodb+srv://<username>:<password>@<cluster-url>/<database-name>?retryWrites=true&w=majority"
export JWT_SECRET="replace-this-with-a-long-random-secret-at-least-32-characters"
mvn spring-boot:run
```

The API runs on `http://localhost:8080` by default. The application also reads `PORT` for the server port.

### 3. Start the Frontend

Open a second terminal from the repository root:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). Register an account to start using the application.

## Environment Variables

The backend uses the following environment variables:

| Variable | Purpose | Default |
| --- | --- | --- |
| `MONGODB_URI` | MongoDB Atlas connection string | Required |
| `PORT` | Backend server port | `8080` |
| `JWT_SECRET` | Secret used to sign JWT tokens | Development fallback in local configuration; set a strong secret outside local development |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins | `http://localhost:5173,http://localhost:4173` |

For deployment, configure these variables in the backend hosting provider's environment settings. Use the MongoDB Atlas connection string as `MONGODB_URI`, set a strong private `JWT_SECRET`, and configure `CORS_ORIGINS` to include the deployed frontend origin. Set `PORT` as required by the hosting platform.

Never publish real connection strings, passwords, or JWT secrets in the repository.

## Project Structure

```text
ledger-finance-tracker/
├── backend/
│   ├── src/main/java/com/ledger/   Spring Boot application source
│   ├── src/main/resources/
│   │   └── application.properties  MongoDB and application configuration
│   ├── Dockerfile                  Backend container build
│   └── pom.xml                     Maven dependencies
└── frontend/
    ├── src/
    │   ├── pages/                  Application pages
    │   ├── api.js                  API request wrapper
    │   └── auth.jsx                Authentication/session handling
    └── package.json                Frontend dependencies and scripts
```

## Deployment

The frontend and backend are deployed separately.

- **Frontend:** Deploy the `frontend/` application to Vercel (or another static frontend host).
- **Backend:** Deploy the Spring Boot application from `backend/` to a Java/container hosting provider such as Render.
- **Database:** Use MongoDB Atlas as the hosted database.

Make sure the frontend sends API requests to the deployed backend, the backend has the correct `MONGODB_URI`, and the backend CORS configuration allows the deployed frontend domain.

## Notes

- MongoDB Atlas stores the application's persistent data. The previous PostgreSQL and local Docker database instructions no longer apply to this version.
- The frontend communicates with the backend through HTTP API requests.
- Keep secrets in environment variables or the hosting provider's secret configuration, not in source control.
