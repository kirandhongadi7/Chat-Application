# Chat Application

A full-stack chat application built with Node.js, Express, MongoDB, React, Bootstrap, and Axios.

## Project Structure

```text
Chat Application/
├── backend/
│   ├── auth/auth.js        # Register & login routes
│   ├── db/db.connect.js    # Cached MongoDB connection helper
│   ├── models/
│   │   ├── Messages.js     # Mongoose schema for messages
│   │   └── User.js         # Mongoose schema for users & password verification
│   ├── index.js            # Express app & REST endpoints
│   ├── vercel.json         # Vercel Node deployment config
│   └── package.json
└── frontend/
    ├── public/favicon.svg
    ├── src/
    │   ├── api/axios.js    # Axios instance & API base URL
    │   ├── components/     # AuthForm, Navbar, UserList, ChatWindow
    │   ├── context/        # AuthContext & ChatContext
    │   ├── App.jsx
    │   └── main.jsx
    ├── index.html
    ├── vite.config.js
    └── package.json
```

## Features

- User registration and login (`bcrypt` password hashing + JWT generation on registration)
- User directory with search (`GET /users`)
- One-to-one messaging persisted in MongoDB (`GET /messages`, `POST /messages`)
- React Context (`AuthContext` and `ChatContext`) with Bootstrap 5 UI and automatic message polling

## Environment Variables

Create `backend/.env`:

```env
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
PORT=5001
```

Optionally create `frontend/.env` to point the frontend to a local or custom backend:

```env
VITE_API_URL=http://localhost:5001
```

## Running Locally

### 1. Start the backend

```bash
cd backend
npm install
npm run dev
```

### 2. Start the frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend runs on `http://localhost:3000`.

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/` | Health check (`Working fine`) |
| `POST` | `/auth/register` | Register a new user (`{ username, password }`) |
| `POST` | `/auth/login` | Log in an existing user (`{ username, password }`) |
| `GET` | `/users?currentUser=<username>` | List all other users |
| `GET` | `/messages?sender=<user1>&receiver=<user2>` | Fetch conversation messages |
| `POST` | `/messages` | Save a message (`{ sender, receiver, message }`) |

## Deploying on Vercel

### Backend (`backend/`)
- Set the Vercel Root Directory to `backend`.
- Add `MONGO_URI` and `JWT_SECRET` in **Vercel → Project → Settings → Environment Variables**.
- `backend/vercel.json` routes all requests to `index.js`, which exports the Express `app`.

### Frontend (`frontend/`)
- Set the Vercel Root Directory to `frontend` (Framework: Vite, Build Command: `npm run build`, Output Directory: `dist`).
- Set `VITE_API_URL` in Vercel Environment Variables to your deployed backend URL if different from the default in `frontend/src/api/axios.js`.
