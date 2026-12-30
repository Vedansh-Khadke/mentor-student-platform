# Mentor–Student Platform

A web app where a mentor and a student join a private session to **video call**, **chat**, and **edit and run code together** in real time.

| Part | Tech |
|---|---|
| Frontend | Next.js 16 (React + TypeScript), Tailwind CSS, Monaco Editor |
| Backend | Spring Boot 4.1 (Java 21): Web MVC, Security (JWT), Data JPA, WebSocket (STOMP) |
| Database | PostgreSQL (Neon for local dev and production) |
| Running code | [Wandbox](https://wandbox.org), a free online compiler (no key needed) |
| Video | WebRTC, with signaling over the Spring WebSocket |

## Project structure

```
mentor-student-platform/
├── pom.xml          # root aggregator so IntelliJ detects the backend
├── backend/         # Spring Boot API + WebSocket server (port 8080)
└── frontend/        # Next.js app (port 3000)
```

## Setup in IntelliJ IDEA

1. **Open** the repo folder (`mentor-student-platform`) with File > Open. IntelliJ detects the Maven project from the root `pom.xml` and downloads dependencies.
2. **Project SDK:** File > Project Structure > Project > SDK = Java 21.
3. **Lombok:** IntelliJ bundles the Lombok plugin. If asked, click "Enable annotation processing".
4. **Backend secrets:** copy `backend/.env.example` to `backend/.env` and fill in your Neon database values and a `JWT_SECRET`. `.env` is git-ignored.
5. **Run the backend:** open `backend/src/main/java/com/mentor/platform/PlatformApplication.java` and click the green ▶ next to `main`.
   Check http://localhost:8080/api/health, which should show `"database":"UP"`.
6. **Frontend:** open IntelliJ's Terminal (Alt+F12):
   ```
   cd frontend
   copy .env.example .env.local
   npm install
   npm run dev
   ```
   Open http://localhost:3000. It should show Backend UP and Database UP.

## Video call notes

- Video goes directly between the two browsers (WebRTC); the server only relays the setup messages.
- Uses Google's free STUN servers. For strict networks, add a free TURN server: see `frontend/.env.example`.
- Browsers only allow the camera on `localhost` or `https://` sites.

## Running code

- Press **Run** (or Ctrl+Enter). The mentor and the student both see the output.
- Java, Python, JavaScript, TypeScript, C++, C, Go and SQL run on Wandbox. HTML and CSS show a live preview instead.
- If the program reads input (`Scanner`, `input()`), type the input in the **Input** tab before you press Run.
- **Why not run it on our own backend?** The code could read our database password or loop forever. Wandbox runs it in a sandbox. This also means the code you run is sent to wandbox.org, so don't put real passwords in it.
- Wandbox is run by volunteers and has no uptime promise. To use another server with the same API, set `RUNNER_URL`.

## Without IntelliJ

```
cd backend
mvnw.cmd spring-boot:run      # Windows   (./mvnw spring-boot:run on Mac/Linux)
mvnw.cmd test                 # run tests (uses an in-memory H2 database)
```

## Build plan

1. ✅ Setup (backend + frontend + DB connection)
2. ✅ Auth with JWT and mentor/student roles
3. ✅ Sessions: create, join by link, end
4. ✅ Shared code editor (STOMP WebSocket + Monaco)
5. ✅ Chat with saved history
6. ✅ Video call (WebRTC)
7. ✅ Integration and reconnect handling
8. ✅ Deployment (Render + Vercel + Neon, all free): see [DEPLOY.md](DEPLOY.md)

## API so far

| Method | Path | Who | What |
|---|---|---|---|
| GET | `/api/health` | anyone | backend + database status |
| POST | `/api/auth/signup` | anyone | `{name, email, password, role}` → `{token, user}` |
| POST | `/api/auth/login` | anyone | `{email, password}` → `{token, user}` |
| GET | `/api/auth/me` | logged in | current user |
| GET | `/api/auth/mentor-only` | MENTOR | role-check demo |
| POST | `/api/sessions/create` | MENTOR | `{title}` → new session (WAITING) |
| POST | `/api/sessions/join` | logged in | `{sessionId}` → student joins (ACTIVE) |
| POST | `/api/sessions/end` | participant | `{sessionId}` → ENDED |
| GET | `/api/sessions/{id}` | participant | session details |
| GET | `/api/sessions/mine` | logged in | my sessions, newest first |

| GET | `/api/sessions/{id}/code` | participant | latest editor code + language |
| GET | `/api/sessions/{id}/messages` | participant | chat history, oldest first |
| GET | `/api/sessions/{id}/presence` | participant | `{online: [userIds]}` |
| POST | `/api/sessions/{id}/run` | participant | `{code, language, stdin}` → the result of the run |

Send the token as `Authorization: Bearer <token>`.

## Real-time (STOMP over WebSocket at `/ws`, SockJS fallback)

Send the JWT in the STOMP CONNECT frame: `Authorization: Bearer <token>`.

| Direction | Destination | Payload |
|---|---|---|
| send | `/app/session/{id}/code` | `{code, language}` |
| subscribe | `/topic/session/{id}/code` | `{code, language, senderId}` |
| send | `/app/session/{id}/chat` | `{content}` |
| subscribe | `/topic/session/{id}/run` | `{runId, state: RUNNING/DONE/PREVIEW/FAILED, runByName, result, …}` |
| subscribe | `/topic/session/{id}/chat` | `{id, senderId, senderName, content, sentAt}` |
| send | `/app/session/{id}/signal` | `{type: ready/offer/answer/ice/leave, data}` |
| subscribe | `/topic/session/{id}/signal` | same + `senderId` (WebRTC signaling) |
| subscribe | `/topic/session/{id}/presence` | `{online: [userIds]}` when someone joins/leaves the room |
| subscribe | `/topic/session/{id}/status` | the session (on join / end) |
| subscribe | `/user/queue/errors` | error text if a message was rejected |

Only the session's mentor and student may subscribe to its topics.
