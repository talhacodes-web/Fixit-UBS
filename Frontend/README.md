# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Vercel deployment

Deploy `Frontend` and `Backend` as separate Vercel projects. Set `Frontend` and `Backend` as the respective project root directories.

- In the Frontend project's Production environment, set `VITE_API_BASE_URL=https://fixit-ubs-bknd.vercel.app/api`. The same URL is the production fallback if the build variable is missing.
- In the Backend project's Production environment, set `CLIENT_URL=https://fixit-ubs.vercel.app`, `MONGODB_URI` to the MongoDB Atlas connection string, `JWT_SECRET`, and a separate `JWT_REFRESH_SECRET`. Both JWT secrets must be at least 32 bytes; the refresh secret must differ from the access secret.
- Keep credentials enabled for cross-origin API calls. The backend only allows the configured `CLIENT_URL` origins and the frontend sends cookies with requests.
- Use the Frontend `dist` output for Vercel. Its rewrite configuration serves the React app for direct navigation and page refreshes.

After redeploying, check `https://fixit-ubs-bknd.vercel.app/api/health` returns a connected database, then test sign-in and an authenticated page from `https://fixit-ubs.vercel.app`.
