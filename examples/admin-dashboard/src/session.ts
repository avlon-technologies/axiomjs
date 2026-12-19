import { store } from "axiomjs";

export const session = store({
  name: "session",
  state: { token: "", canEditUsers: false },
  actions: {
    signIn(draft, granted: { token: string; canEditUsers: boolean }) {
      draft.token = granted.token;
      draft.canEditUsers = granted.canEditUsers;
    },
    signOut(draft) {
      draft.token = "";
      draft.canEditUsers = false;
    },
  },
});
