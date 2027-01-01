import { queryOptions } from "@tanstack/react-query";
import { createAuthClient } from "better-auth/client";

export const authClient = createAuthClient();

export const sessionQuery = queryOptions({
  queryKey: ["session"],
  queryFn: async () => {
    const { data, error } = await authClient.getSession();
    if (error) throw new Error("Could not check who is signed in", { cause: error });
    return data;
  },
});
