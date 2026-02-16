# Protrend Backend

Feature-based Node.js + Express architecture using EJS template rendering and secure JWT auth.

## Folder structure

```text
src
+-- app
¦   +-- app.js
¦   +-- routes.js
+-- config
¦   +-- env.js
+-- db
¦   +-- connect.js
+-- features
¦   +-- auth
¦   ¦   +-- controllers
¦   ¦   ¦   +-- auth.controller.js
¦   ¦   +-- middlewares
¦   ¦   ¦   +-- auth.middleware.js
¦   ¦   +-- models
¦   ¦   ¦   +-- user.model.js
¦   ¦   +-- routes
¦   ¦   ¦   +-- auth.routes.js
¦   ¦   +-- services
¦   ¦   ¦   +-- auth.service.js
¦   ¦   +-- validators
¦   ¦       +-- auth.validator.js
¦   +-- health
¦       +-- controllers
¦       ¦   +-- health.controller.js
¦       +-- routes
¦       ¦   +-- health.routes.js
¦       +-- views
¦           +-- index.ejs
+-- middlewares
¦   +-- error-handler.js
¦   +-- validate-request.js
+-- shared
¦   +-- constants
¦   +-- utils
+-- server.js
```

## Auth API

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/logout`
- `GET /api/auth/me` (requires `Authorization: Bearer <accessToken>`)

## Run

1. Install dependencies:

```bash
npm install
```

2. Start development server:

```bash
npm run dev
```

3. Health page:

- `http://localhost:4000/health`

Expected output: HTML page with `Trading View is running`.