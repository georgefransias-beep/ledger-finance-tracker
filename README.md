# Ledger

### Developer guide

Ledger is a full stack personal finance application. The React client talks to a Spring Boot REST API, which authenticates requests and stores account, transaction, and budget documents in MongoDB.

| Client | API | Persistence |
| --- | --- | --- |
| React 18, React Router, Vite | Java 21, Spring Boot 3.4, Spring Security | MongoDB, Spring Data MongoDB |

All amounts are whole Indonesian rupiah (IDR). Authentication uses JWTs; passwords are stored as BCrypt hashes. Each transaction and budget is scoped to its owner.

## Repository map

```text
.
├── backend/
│   ├── pom.xml
│   └── src/main/
│       ├── java/com/ledger/
│       │   ├── auth/           Registration, login, current-user API
│       │   ├── budget/         Budget document, repository, controller
│       │   ├── common/         Categories, periods, sample data, errors
│       │   ├── config/         Security and CORS configuration
│       │   ├── security/       JWT service and authentication filter
│       │   ├── summary/        Period totals and chart series
│       │   ├── transaction/    Transaction document, repository, controller
│       │   └── user/           User document and repository
│       └── resources/application.properties
└── frontend/
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── pages/              Overview, Transactions, Statistics, Budgets, Settings, Auth
        ├── api.js              Fetch client and API error handling
        ├── auth.jsx            Authentication state and token lifecycle
        ├── forms.jsx           Transaction and budget forms
        ├── shell.jsx           Shared forms, refresh state, and notifications
        ├── settings.jsx        Browser accent preference
        └── styles.css          Shared and responsive styles
```

## Architecture

```mermaid
flowchart LR
    UI[React UI] -->|/api via Vite proxy| REST[Spring Boot controllers]
    REST --> AUTH[Spring Security and JWT filter]
    AUTH --> DATA[Spring Data repositories]
    DATA --> DB[(MongoDB)]
    UI --> PREF[localStorage: token and accent]
```

The browser calls relative `/api` paths through `frontend/src/api.js`. Vite proxies those requests to the backend in development and preview. The backend validates requests, resolves the current user from the JWT, and queries user-owned records. The client never connects to MongoDB directly.

## Development setup

### Prerequisites

- Java 21
- Maven 3.9 or later
- Node.js 18 or later and npm
- MongoDB running locally or a MongoDB Atlas connection

### Configure and run the API

The backend requires `MONGODB_URI`. Run it from the `backend` directory:

```bash
cd backend
export MONGODB_URI="mongodb://localhost:27017/ledger"
export JWT_SECRET="replace-with-a-long-random-secret"
mvn spring-boot:run
```

The API listens on `http://localhost:8080` by default. Spring Boot reads environment variables directly; a `.env` file is not loaded automatically. The development JWT secret has a default, but use a private random value outside local development.

### Configure and run the client

In another terminal:

```bash
cd frontend
npm install
npm run dev
```

Vite serves the app at `http://localhost:5173` and proxies `/api` to `http://localhost:8080`. Set `VITE_BACKEND_URL` to change the proxy target. Vite loads frontend environment files such as `frontend/.env.local`.

### Commands

Run from `frontend/`:

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server. |
| `npm run build` | Build the production client into `dist/`. |
| `npm run preview` | Serve the production build locally. |

Run from `backend/`:

| Command | Description |
| --- | --- |
| `mvn spring-boot:run` | Start the API in development. |
| `mvn package` | Compile and package the API. |

## Configuration reference

| Variable | Component | Default | Notes |
| --- | --- | --- | --- |
| `MONGODB_URI` | Backend | None | Required MongoDB connection string. |
| `JWT_SECRET` | Backend | Development-only secret | Use a private random value outside local development. |
| `PORT` | Backend | `8080` | HTTP listen port. |
| `CORS_ORIGINS` | Backend | `http://localhost:5173,http://localhost:4173` | Comma-separated browser origins. |
| `VITE_BACKEND_URL` | Frontend | `http://localhost:8080` | Vite proxy destination for development and preview. |

## API conventions

Registration and login are public. All other `/api` endpoints require an `Authorization: Bearer <token>` header. The client attaches the token and clears it after an unauthorized response.

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Create a user and seed sample records. Fields: `name`, `email`, `password`. |
| `POST` | `/api/auth/login` | Authenticate and return a token. Fields: `email`, `password`. |
| `GET` | `/api/auth/me` | Return the authenticated user. |
| `GET` | `/api/transactions?period=&type=&q=` | List transactions with optional filters. |
| `POST` | `/api/transactions` | Create a transaction. |
| `PUT` | `/api/transactions/{id}` | Update a transaction. |
| `DELETE` | `/api/transactions/{id}` | Delete a transaction. |
| `GET` | `/api/budgets` | List budgets with current-month spending totals. |
| `POST` | `/api/budgets` | Create a budget. |
| `PUT` | `/api/budgets/{id}` | Update a budget. |
| `DELETE` | `/api/budgets/{id}` | Delete a budget. |
| `GET` | `/api/summary?period=monthly` | Return totals, category breakdowns, and chart buckets. |
| `POST` | `/api/demo/reset` | Replace the authenticated user's sample records. |

Supported period values are `daily`, `weekly`, `monthly`, `yearly`, and `all`. Transaction type values are `INCOME` and `EXPENSE`; list filtering accepts `income`, `expense`, or `all`. Transactions use ISO dates (`YYYY-MM-DD`) and positive whole-number amounts.

Example transaction payload:

```json
{
  "type": "EXPENSE",
  "title": "Lunch",
  "amount": 45000,
  "category": "Food & drinks",
  "txDate": "2025-01-15",
  "note": "Optional note"
}
```

Expense creation and updates are rejected when the account's remaining balance is insufficient. Budget categories must be valid expense categories; `displayName` is optional and is used only as the UI label.

## Application areas

| Page | Main implementation |
| --- | --- |
| Overview | `frontend/src/pages/Overview.jsx` |
| Transactions and CSV export | `frontend/src/pages/Transactions.jsx` |
| Statistics and charts | `frontend/src/pages/Statistics.jsx`, `frontend/src/ui.jsx` |
| Budgets | `frontend/src/pages/Budgets.jsx` |
| Settings | `frontend/src/pages/Settings.jsx`, `frontend/src/settings.jsx` |
| Shared navigation and overlays | `frontend/src/Layout.jsx`, `frontend/src/shell.jsx`, `frontend/src/forms.jsx` |

New accounts receive example transactions and budgets from `SampleDataService`. The **Restore sample data** action deletes the signed-in user's current transactions and budgets before reseeding them. Accent preferences are stored locally in the browser and are not synced to the account.

## Deployment notes

- Set `MONGODB_URI`, `JWT_SECRET`, `PORT`, and `CORS_ORIGINS` in the backend environment.
- Set `VITE_BACKEND_URL` for the frontend's Vite proxy where applicable. The Vercel rewrite is configured in `frontend/vercel.json`.
- Do not deploy with the development JWT secret.
- Review allowed CORS origins before exposing the API to browsers outside local development.
