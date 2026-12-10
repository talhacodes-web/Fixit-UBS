# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Deploying to Vercel

Deploy the frontend and backend as separate Vercel projects:

1. Set the frontend project's **Root Directory** to `Frontend`, build command to `npm run build`, and output directory to `dist`. Set `VITE_API_BASE_URL=https://fixit-ubs-bknd.vercel.app/api` in the frontend's Vercel environment.
2. Set the backend project's **Root Directory** to `Backend`. Vercel detects the exported Express app in `src/app.js` and serves its `/api` routes.
3. Configure the backend production environment with `MONGODB_URI`, `JWT_SECRET` (at least 32 bytes), `JWT_REFRESH_SECRET` (at least 32 bytes and different from `JWT_SECRET`), and `CLIENT_URL=https://fixit-ubs.vercel.app`.
4. Add `IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_PRIVATE_KEY`, and `IMAGEKIT_URL_ENDPOINT` to the backend if complaint-image uploads are enabled.
5. Add the environment variables to the appropriate Vercel environments, then deploy the backend and frontend. Confirm `https://fixit-ubs-bknd.vercel.app/api/health` reports a connected database and test login, refresh, logout, direct page refresh, and image uploads.

The initial account seed script also needs `INITIAL_ADMIN_NAME`, `INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_PASSWORD`, and `SUPERVISOR_EMAIL_TEMPLATE` (with a `{team}` placeholder); `INITIAL_FURNITURE_MEMBER_1_EMAIL` is used if seeding that account. These are seed-time values, not required for normal API requests.

Vercel Functions have a 4.5 MB default request-body limit, while complaint images allow up to 5 MB. To retain uploads at the full application limit, enable Vercel's larger request-body option for the backend project (`VERCEL_SUPPORT_LARGE_REQUEST_BODY=1`) and its required 4 GB Performance memory setting where available. Otherwise, requests exceeding Vercel's default limit will be rejected before reaching the upload handler.

For Atlas, allow connections from the backend's Vercel egress path (or use a supported static egress/private connectivity option). Vercel and MongoDB Atlas availability, quotas, and deployments determine uptime; serverless hosting cannot guarantee uninterrupted 24/7 availability.
