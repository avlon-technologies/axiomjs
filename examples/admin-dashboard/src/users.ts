import { store } from "axiomjs";
import { http, type User } from "./api";

export const users = store({
  name: "users",
  state: { list: [] as User[], status: "loading" as "loading" | "ready" | "failed" },
  actions: {
    loading(draft) {
      draft.status = "loading";
    },
    loaded(draft, list: User[]) {
      draft.list = list;
      draft.status = "ready";
    },
    failed(draft) {
      draft.status = "failed";
    },
    updated(draft, user: User) {
      draft.list = draft.list.map((old) => (old.id === user.id ? user : old));
    },
  },
});

/** Requests happen out here; the store only records their outcome. */
export async function loadUsers(signal: AbortSignal): Promise<void> {
  users.loading();
  try {
    users.loaded(await http.get<User[]>("/users", { signal }));
  } catch {
    if (!signal.aborted) users.failed();
  }
}
