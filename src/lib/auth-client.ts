"use client";

import { createAuthClient } from "better-auth/react";

// Same-origin client: works on localhost, previews and production without config.
export const authClient = createAuthClient();
