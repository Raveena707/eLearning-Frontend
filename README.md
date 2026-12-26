# Fieldwork LMS frontend

This Next.js application uses the Spring Cloud Gateway for catalog, account,
enrollment, progress and instructor actions. It uses CSS for its visual design.

## Screenshots

### Home
![Fieldwork home page](docs/screenshots/home.png)

### Create account
![Create account window](docs/screenshots/create-account.png)

## Start locally

Start Eureka, the gateway, auth, course, and order. Configure the services'
development databases using the [backend setup guide](https://github.com/Raveena707/eLearning-Microservices-Backend/blob/main/aidlc-docs/operations/development.md).
The gateway defaults to port 8080. Then run from the iamandroid_lms_frontend project:

```powershell
npm.cmd ci
Copy-Item .env.example .env.local
npm.cmd run dev
```

Open [localhost:5173](http://localhost:5173). Set `LMS_GATEWAY_URL` in
`.env.local` to the gateway address used by the Next.js server. If browsers use a different address, set `LMS_PUBLIC_GATEWAY_URL` to that origin for social sign-in. Use `/login` and `/register` for dedicated sign-in and sign-up pages. The Studio link appears
for accounts with `ROLE_ADMIN` or `ROLE_INSTRUCTOR`. Regular registration uses
the backend's trainee role.

| Screen | Backend behavior |
| --- | --- |
| Explore and course detail | Course and category reads, curriculum and lesson previews |
| Sign in, registration, and My account | Auth login, registration, and current-user details from `GET /api/v1/auth/me` |
| My learning | List enrollments, enroll and read or update course progress |
| Studio | Create categories and courses, then add modules and lessons |

Progress is shown using the backend's aggregate response. The API returns no
per-lesson completion history, so reopening a course restores the aggregate.
Registration asks for a display name, email, and password. Sign-in returns a signed access token; the frontend server keeps it in an encrypted httpOnly cookie and sends it to the gateway as a Bearer token. Your roles are refreshed from the Auth API on each session read, and the account screen shows when the token expires. The current Auth API exposes that name, account email, roles, enabled status and ID. Legacy accounts created before the name field was added return a null name. The Spring application has profile, instructor and trainee entities, but no controller for reading or updating their details. Bio and similar fields are unavailable through the API.

The catalog API supplies prices without a currency code. Set
`NEXT_PUBLIC_COURSE_CURRENCY` only when one currency applies to all courses.

## Run a production build

Run `npm run build`, then `npm start`. Set a persistent, private random
`LMS_SESSION_SECRET` of at least 32 bytes and serve the frontend over HTTPS.
Set `LMS_APP_ORIGIN` to its public origin when a reverse proxy terminates TLS.
The backend uses Bearer access tokens. The frontend encrypts the token in an
HttpOnly session cookie so the server can authenticate requests to the
gateway; it never sends the token to the browser. Keep the gateway and service
addresses on a trusted network.
