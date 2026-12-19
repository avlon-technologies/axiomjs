import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { component, createRouter, html, onCleanup, settled, state, type GuardResult, type RouteProps } from "axiomjs";
import { render } from "./helpers";

const start = location.href;
const base = "/app";
const at = () => location.pathname.slice(base.length) + location.search;
/** Waits for the browser to finish a back or forward step. */
const travel = async (delta: number) => {
  const done = new Promise((resolve) => addEventListener("popstate", resolve, { once: true }));
  history.go(delta);
  await done;
  await settled();
};

beforeEach(() => history.pushState(null, "", `${base}/`));
afterEach(() => history.pushState(null, "", start));

const page = (name: string) => component(() => () => html`<h1>${name}</h1>`);
const Product = component<RouteProps<"/products/:id">>((props) => () => html`<h1>Product ${props.params.id} ${props.query.tab}</h1>`);
const NotFound = page("Not found");

describe("matching", () => {
  it("renders deep links, decodes parameters and follows back and forward", async () => {
    history.replaceState(null, "", `${base}/products/a%20b?tab=x`);
    const router = createRouter({ base, routes: [{ path: "/", component: page("Home") }, { path: "/products/:id", component: Product }, { path: "*", component: NotFound }] });
    const { text } = render(router.outlet());
    expect(text()).toBe("Product a b x");
    expect([router.path, router.params, router.query]).toEqual(["/products/a%20b", { id: "a b" }, { tab: "x" }]);
    expect(await router.navigate("/products/p2")).toBe(true);
    await settled();
    expect([text(), at()]).toEqual(["Product p2", "/products/p2"]);
    await travel(-1);
    expect([text(), at()]).toEqual(["Product a b x", "/products/a%20b?tab=x"]);
    await travel(1);
    expect([text(), at()]).toEqual(["Product p2", "/products/p2"]);
    await router.navigate("?tab=y", { replace: true });
    await settled();
    expect([text(), at()]).toEqual(["Product p2 y", "/products/p2?tab=y"]);
    await travel(-1);
    expect(text()).toBe("Product a b x");
  });

  it("prefers specific routes regardless of order, and handles unknown and malformed paths", async () => {
    const router = createRouter({
      base,
      routes: [
        { path: "*", component: NotFound },
        { path: "/users/:id", component: page("User") },
        { path: "/users/new", component: page("New") },
        { path: "/files/*", component: component<RouteProps<"/files/*">>((props) => () => html`File ${props.params["*"]}`) },
        { path: "/files", component: page("Files") },
      ],
    });
    const { text } = render(router.outlet());
    const open = async (path: string) => (await router.navigate(path), await settled(), text());
    expect(await open("/users/new")).toBe("New");
    expect(await open("/users/7/")).toBe("User");
    expect(await open("/files")).toBe("Files");
    expect(await open("/files/a/b")).toBe("File a/b");
    expect(await open("/nope")).toBe("Not found");
    expect(at()).toBe("/nope");
    expect(await open("/users/%E0%A4%A")).toBe("Not found");
    await expect(router.navigate("https://example.com/")).rejects.toThrow(/path inside the application/);
    await expect(router.navigate("//example.com/")).rejects.toThrow(/path inside the application/);
    await expect(router.navigate("users")).rejects.toThrow(/received "users"/);
    expect(router.href("/files")).toBe("/app/files");
  });

  it("explains invalid route tables", () => {
    expect(() => createRouter({ routes: [{ path: "/a/:x", component: NotFound }, { path: "/a/:y", component: NotFound }] })).toThrow('Routes "/a/:x" and "/a/:y" match the same URLs');
    expect(() => createRouter({ routes: [{ path: "/a" }] })).toThrow(/needs a component/);
    expect(() => createRouter({ routes: [{ path: "/*/a", component: NotFound }] })).toThrow(/last segment/);
  });
});

describe("nested routes", () => {
  it("keeps layouts and cleans up the child that was left", async () => {
    const cleaned: string[] = [];
    const tab = (name: string) =>
      component(() => {
        onCleanup(() => void cleaned.push(name));
        return () => name;
      });
    const Layout = component<RouteProps>((props) => {
      const own = state({ n: 0 });
      return () => html`<button @click=${() => own.n++}>${own.n}</button><main>${props.outlet}</main>`;
    });
    const router = createRouter({
      base,
      routes: [
        { path: "/", redirect: "/settings" },
        { path: "/settings", component: Layout, children: [{ path: "", component: tab("general") }, { path: "users", component: tab("users") }] },
      ],
    });
    const { find, text, dispose } = render(router.outlet());
    expect([text(), at()]).toEqual(["0general", "/settings"]);
    const button = find("button");
    button.click();
    await router.navigate("/settings/users");
    await settled();
    expect(text()).toBe("1users");
    expect(find("button")).toBe(button);
    expect(cleaned).toEqual(["general"]);
    dispose();
    expect(cleaned).toEqual(["general", "users"]);
  });
});

describe("guards", () => {
  const setup = (guard: () => GuardResult | Promise<GuardResult>) => {
    const router = createRouter({
      base,
      routes: [
        { path: "/", component: page("Home") },
        { path: "/other", component: page("Other") },
        { path: "/sign-in", component: page("Sign in") },
        { path: "/secret", component: page("Secret"), guard },
        { path: "*", component: NotFound },
      ],
    });
    return { router, ...render(router.outlet()) };
  };

  it("allows, denies and redirects", async () => {
    let answer: GuardResult = false;
    const { router, text } = setup(() => answer);
    expect(await router.navigate("/secret")).toBe(false);
    expect([text(), at()]).toEqual(["Home", "/"]);
    answer = { redirect: "/sign-in" };
    expect(await router.navigate("/secret")).toBe(true);
    await settled();
    expect([text(), at()]).toEqual(["Sign in", "/sign-in"]);
    answer = true;
    await router.navigate("/secret");
    await settled();
    expect(text()).toBe("Secret");
  });

  it("ignores a late answer for an abandoned navigation", async () => {
    let answer!: (result: GuardResult) => void;
    const { router, text } = setup(() => new Promise((resolve) => (answer = resolve)));
    const abandoned = router.navigate("/secret");
    expect(router.pending).toBe(true);
    await router.navigate("/other");
    answer(true);
    expect(await abandoned).toBe(false);
    await settled();
    expect([text(), at(), router.pending]).toEqual(["Other", "/other", false]);
  });

  it("restores the address after a denied back", async () => {
    let allow = true;
    const { router, text } = setup(() => allow);
    await router.navigate("/secret");
    await router.navigate("/other");
    allow = false;
    const steps = new Promise<void>((resolve) => {
      let count = 0;
      const listen = () => {
        if (++count === 2) {
          removeEventListener("popstate", listen);
          resolve();
        }
      };
      addEventListener("popstate", listen);
    });
    history.back();
    await steps;
    await settled();
    expect([text(), at()]).toEqual(["Other", "/other"]);
  });

  it("restores the address after a denied back over jumps within the page", async () => {
    let allow = true;
    const { router, text, host } = setup(() => allow);
    const links = document.createElement("div");
    links.innerHTML = '<a href="#x">x</a><a href="#y">y</a>';
    host.append(links);
    const jump = async (index: number) => {
      const done = new Promise((resolve) => addEventListener("popstate", resolve, { once: true }));
      links.querySelectorAll("a")[index]!.click();
      await done;
    };
    await router.navigate("/secret");
    await router.navigate("/other");
    await jump(0);
    await jump(1);
    // Repeating a jump replaces its entry instead of adding one.
    await jump(1);
    expect(location.hash).toBe("#y");
    await travel(-1);
    expect([text(), location.hash]).toEqual(["Otherxy", "#x"]);
    await travel(1);
    allow = false;
    for (const [from, delta] of [["#y", -3], ["#x", -2], ["", -1]] as const) {
      expect(location.hash).toBe(from);
      const undone = new Promise<void>((resolve) => {
        let count = 0;
        const listen = () => {
          if (++count < 2) return;
          removeEventListener("popstate", listen);
          resolve();
        };
        addEventListener("popstate", listen);
      });
      history.go(delta);
      await undone;
      await settled();
      expect([text(), at(), location.hash]).toEqual(["Otherxy", "/other", from]);
      if (from) await travel(-1);
    }
  });

  it("shows not-found when the first page is denied, and treats a failing guard as a denial", async () => {
    history.replaceState(null, "", `${base}/secret`);
    expect(setup(() => false).text()).toBe("Not found");
    history.replaceState(null, "", `${base}/`);
    const errors: string[] = [];
    vi.stubGlobal("reportError", (error: Error) => errors.push(error.message));
    const { router, text } = setup(() => Promise.reject(new Error("offline")));
    expect(await router.navigate("/secret")).toBe(false);
    expect([text(), errors[0]]).toEqual(["Home", '[axiom] Guard for "/secret" failed: offline']);
    vi.unstubAllGlobals();
  });

  it("stops redirect loops", async () => {
    const errors: string[] = [];
    vi.stubGlobal("reportError", (error: Error) => errors.push(error.message));
    const router = createRouter({ base, routes: [{ path: "/", component: page("Home") }, { path: "/a", redirect: "/b" }, { path: "/b", redirect: "/a" }] });
    render(router.outlet());
    expect(await router.navigate("/a")).toBe(false);
    expect(errors[0]).toMatch(/too many redirects/);
    vi.unstubAllGlobals();
  });
});

describe("links", () => {
  it("handles ordinary internal links only, and stops with the outlet", async () => {
    const router = createRouter({ base, routes: [{ path: "/", component: page("Home") }, { path: "/about", component: page("About") }, { path: "*", component: NotFound }] });
    const { host, text, dispose, find } = render(
      component(() => () => html`
        <a id="in" href="/app/about"><b>About</b></a>
        <a id="blank" href="/app/about" target="_blank">x</a>
        <a id="download" href="/app/about" download>x</a>
        <a id="file" href="/app/manual.pdf">x</a>
        <a id="outside" href="/other">x</a>
        <a id="external" href="https://example.com/">x</a>
        <a id="hash" href="#part">x</a>
        <main>${router.outlet()}</main>
      `),
    );
    let prevented: boolean | undefined;
    // Runs after the router and keeps the test page from navigating away.
    const last = (event: Event) => {
      prevented = event.defaultPrevented;
      event.preventDefault();
    };
    window.addEventListener("click", last);
    const click = (selector: string, init: MouseEventInit = {}) => {
      find(selector).dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, composed: true, ...init }));
      return prevented;
    };
    for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }]) expect(click("#in", init)).toBe(false);
    for (const id of ["blank", "download", "file", "outside", "external", "hash"]) expect(click(`#${id}`), id).toBe(false);
    expect(at()).toBe("/");
    expect(click("#in b")).toBe(true);
    await settled();
    expect(text()).toMatch(/About$/);
    expect(at()).toBe("/about");
    const link = find("#in");
    dispose();
    host.append(link);
    expect(click("#in")).toBe(false);
    window.removeEventListener("click", last);
  });
});
