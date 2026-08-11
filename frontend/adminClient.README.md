# Admin client

The admin client is intended for your authenticated admin frontend.

```ts
import { createHymnalAdminClient } from "./adminClient";

const admin = createHymnalAdminClient({
  baseUrl: import.meta.env.VITE_HYMNAL_ADMIN_URL,
  adminKey: yourAuthenticatedAdminKey
});

const result = await admin.sync();
console.log(result.changes);

await admin.publish();
```

Do not hard-code a GitHub token in the frontend. The frontend only communicates with the Node admin server using its admin authentication mechanism.

For a real production deployment, prefer your existing application authentication/session over exposing a reusable static `ADMIN_KEY` to browser code.
