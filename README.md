# Mentor–Student Platform

A web app where a mentor and a student join a private session to **video call**, **chat**, and **edit and run code together** in real time.

**Live:** https://mentor-student-web.vercel.app

Want every detail? [brains.txt](brains.txt) explains the whole pipeline, every file and every function.

| Part | Tech |
|---|---|
| Frontend | Next.js 16 (React + TypeScript), Tailwind CSS, Monaco Editor |
| Backend | Spring Boot 4.1 (Java 21): Web MVC, Security (JWT), Data JPA, WebSocket (STOMP) |
| Database | PostgreSQL (Neon for local dev and production) |
| Running code | [Compiler Explorer](https://godbolt.org), a free online compiler (no key needed) |
| Video | WebRTC, with signaling over the Spring WebSocket |

## Project structure

```
mentor-student-platform/
├── backend/         # Spring Boot API + WebSocket server (port 8080)
├── frontend/        # Next.js app (port 3000)
├── .vscode/         # starts the dev server in VS Code
├── pom.xml          # root aggregator so IntelliJ detects the backend
├── brains.txt       # the whole project explained in detail
└── DEPLOY.md        # how to put it online for free
```

## Run it in VS Code

You need **Java 21** and **Node.js 20.9 or newer**.

**Only the first time:**

1. **File > Open Folder** and choose `mentor-student-platform` (the whole folder, not only `backend` or `frontend`). If VS Code offers to install the recommended extensions, accept.
2. Copy `backend/.env.example` to `backend/.env` and fill in your Neon database values and a `JWT_SECRET`. Skip this if `backend/.env` already exists. Git ignores this file.
3. Open **Terminal > New Terminal** and install the frontend's libraries:
   ```
   cd frontend
   npm install
   ```

**Every time:**

1. Press **Ctrl+Shift+B**. Two terminals open, one for the backend and one for the frontend.
2. Wait until the backend says `Started PlatformApplication` and the frontend says `Ready`.
3. Open http://localhost:3000. It should show "Backend UP, database UP".
4. To stop, click each terminal and press **Ctrl+C**.

Frontend changes show up when you save. After a backend change, stop the backend and start it again.

**Other tasks** are under **Terminal > Run Task**: only the backend, only the frontend, or the backend tests.
**Breakpoints in Java:** press **F5** to start the backend with the debugger, and run only the frontend task next to it.

**Good to know**

- Stop the backend in IntelliJ before you start it in VS Code. Only one program can use port 8080.
- To try both roles on one computer, log in as the mentor in a normal window and as the student in a private window.
- If your `backend/.env` has the same database as the live site, accounts and sessions you create locally also appear there.

## Run it in IntelliJ IDEA

1. **Open** the repo folder (`mentor-student-platform`) with File > Open. IntelliJ detects the Maven project from the root `pom.xml` and downloads dependencies.
2. **Project SDK:** File > Project Structure > Project > SDK = Java 21.
3. **Lombok:** IntelliJ bundles the Lombok plugin. If asked, click "Enable annotation processing".
4. **Backend secrets:** copy `backend/.env.example` to `backend/.env` and fill in your Neon database values and a `JWT_SECRET`. `.env` is git-ignored.
5. **Run the backend:** open `backend/src/main/java/com/mentor/platform/PlatformApplication.java` and click the green ▶ next to `main`.
   Check http://localhost:8080/api/health/db, which should show `"database":"UP"`.
6. **Frontend:** open IntelliJ's Terminal (Alt+F12):
   ```
   cd frontend
   npm install
   npm run dev
   ```
   Open http://localhost:3000. It should show "Backend UP, database UP".

## Video call notes

- Video goes directly between the two browsers (WebRTC); the server only relays the setup messages.
- Uses Google's free STUN servers. For strict networks, add a free TURN server: see `frontend/.env.example`.
- Browsers only allow the camera on `localhost` or `https://` sites.

## Running code

- Press **Run** (or Ctrl+Enter). The mentor and the student both see the output.
- Java, Python, C++, C, Go and SQL run on Compiler Explorer. SQL runs on a new, empty SQLite database each time. Most runs take 1 to 3 seconds, but Go takes 20 to 40 seconds because the service builds it from scratch.
- JavaScript, TypeScript, HTML and CSS run in each person's own browser, in a sandboxed frame.
- If a Java, Python, C++, C or Go program reads input (`Scanner`, `input()`), type the input in the **Input** tab before you press Run.
- **Why not run it on our own backend?** The code could read our database password or loop forever. Compiler Explorer runs it in a sandbox. This also means the code is sent to godbolt.org, so don't put real passwords in it.
- Compiler Explorer is a free community service with no uptime promise. If it is down, the output panel says so and the rest of the room keeps working.

## Run it in any terminal

Use two terminals. On Mac or Linux, write `./mvnw` instead of `.\mvnw.cmd`.

```
cd backend
.\mvnw.cmd spring-boot:run
```

```
cd frontend
npm run dev
```

Backend tests (they use an in-memory H2 database, not your real one): `.\mvnw.cmd test` in `backend`.

## Where things are stored

| What | Where |
|---|---|
| Code | this folder, and GitHub |
| Secrets | `backend/.env` (never on GitHub), and Render's settings for the live site |
| Accounts, sessions, chat, saved code | the PostgreSQL database at Neon |
| Login token | each person's browser |
| Video | nowhere, it is never recorded |

## Build plan

1. ✅ Setup (backend + frontend + DB connection)
2. ✅ Auth with JWT and mentor/student roles
3. ✅ Sessions: create, join by link, end
4. ✅ Shared code editor (STOMP WebSocket + Monaco)
5. ✅ Chat with saved history
6. ✅ Video call (WebRTC)
7. ✅ Integration and reconnect handling
8. ✅ Deployment (Render + Vercel + Neon, all free): see [DEPLOY.md](DEPLOY.md)

## API

| Method | Path | Who | What |
|---|---|---|---|
| GET | `/api/health` | anyone | is the backend up? (doesn't use the database) |
| GET | `/api/health/db` | anyone | backend + database status |
| POST | `/api/auth/signup` | anyone | `{name, email, password, role}` → `{token, user}` |
| POST | `/api/auth/login` | anyone | `{email, password}` → `{token, user}` |
| GET | `/api/auth/me` | logged in | current user |
| GET | `/api/auth/mentor-only` | MENTOR | role-check demo |
| POST | `/api/sessions/create` | MENTOR | `{title}` → new session (WAITING) |
| POST | `/api/sessions/join` | logged in | `{sessionId}` → student joins (ACTIVE); its two people can also reopen an ended session to read it |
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
