import { fields, onCleanup, report, settled } from "./reactive.js";
import { ComponentView, component, type Component, type Renderable, type View } from "./view.js";

type ParamNames<Path extends string> = Path extends `${infer Head}/${infer Rest}`
  ? ParamNames<Head> | ParamNames<Rest>
  : Path extends `:${infer Name}`
    ? Name
    : Path extends "*"
      ? "*"
      : never;

/** The parameters in a path: `Params<"/users/:id">` is `{ readonly id: string }`. */
export type Params<Path extends string> = string extends Path ? Readonly<Record<string, string>> : { readonly [K in ParamNames<Path>]: string };
export type Query = Readonly<Record<string, string | undefined>>;

/** What a routed component receives. */
export interface RouteProps<Path extends string = string> {
  /** Decoded values of the `:name` parts of the path. */
  params: Params<Path>;
  query: Query;
  /** The matched child route, for a layout to place in its view. */
  outlet: Renderable;
}

export interface GuardContext {
  readonly path: string;
  readonly params: Readonly<Record<string, string>>;
  readonly query: Query;
}

/** Allow with true, deny with false, or send the user elsewhere. */
export type GuardResult = boolean | { redirect: string };

export interface Route {
  /** Segments such as "users/:id", relative to the parent route. "*" matches anything else, and "" is a parent's own page. */
  path: string;
  component?: Component<any>;
  children?: readonly Route[];
  /** Decides whether to open this route and its children. It guides the user; it does not protect data. */
  guard?: (context: GuardContext) => GuardResult | Promise<GuardResult>;
  redirect?: string;
}

export interface RouterOptions {
  routes: readonly Route[];
  /** The path under which the application is hosted, such as "/shop". */
  base?: string;
}

export interface Router {
  /** The current path, without the base. */
  readonly path: string;
  readonly params: Readonly<Record<string, string>>;
  readonly query: Query;
  /** True while waiting for an asynchronous guard. */
  readonly pending: boolean;
  /** Places the current route. The router follows the address bar while an outlet is mounted. */
  readonly outlet: () => View;
  /** Opens a path, or a "?query" of the current one. Resolves to whether it was opened. */
  readonly navigate: (to: string, options?: { replace?: boolean }) => Promise<boolean>;
  /** The URL for a link to `path`, including the base. */
  readonly href: (path: string) => string;
}

interface Branch {
  readonly segments: string[];
  readonly chain: readonly Route[];
  readonly rank: string;
}

interface Target {
  readonly url: URL;
  readonly path: string;
  readonly query: Record<string, string>;
}

type Mode = "start" | "push" | "replace" | "pop";

const split = (path: string) => path.split("/").filter(Boolean);

/** Lists every reachable path, most specific first, so declaration order does not matter. */
function compile(routes: readonly Route[]): Branch[] {
  const branches: Branch[] = [];
  const seen = new Map<string, string>();
  const visit = (list: readonly Route[], prefix: string[], parents: readonly Route[]) => {
    for (const route of list) {
      const segments = [...prefix, ...split(route.path)];
      const chain = [...parents, route];
      const path = `/${segments.join("/")}`;
      if (segments.slice(0, -1).includes("*")) throw new Error(`Route "${path}": "*" must be the last segment.`);
      if (!route.component && !route.children && !route.redirect) throw new Error(`Route "${path}" needs a component, children or a redirect.`);
      if (route.children) visit(route.children, segments, chain);
      // A parent with its own index page is only reachable through that page.
      if (route.children?.some((child) => !split(child.path).length)) continue;
      const shape = segments.map((segment) => (segment[0] === ":" ? ":" : segment)).join("/");
      const other = seen.get(shape);
      if (other) throw new Error(`Routes "${other}" and "${path}" match the same URLs. Remove or change one of them.`);
      seen.set(shape, path);
      const rank = segments.map((segment) => (segment === "*" ? 1 : segment[0] === ":" ? 2 : 3)).join("");
      branches.push({ segments, chain, rank: segments.at(-1) === "*" ? rank : `${rank}4` });
    }
  };
  visit(routes, [], []);
  return branches.sort((a, b) => (a.rank < b.rank ? 1 : -1));
}

function match(branches: Branch[], path: string): { branch: Branch; params: Record<string, string> } | undefined {
  let parts: string[];
  try {
    parts = split(path).map(decodeURIComponent);
  } catch {
    parts = ["\0malformed"];
  }
  for (const branch of branches) {
    const { segments } = branch;
    const open = segments.at(-1) === "*";
    if (open ? parts.length < segments.length - 1 : parts.length !== segments.length) continue;
    const params: Record<string, string> = {};
    const matches = segments.every((segment, i) => {
      if (segment === "*") params["*"] = parts[0] === "\0malformed" ? "" : parts.slice(i).join("/");
      else if (segment[0] === ":") params[segment.slice(1)] = parts[i]!;
      else return segment === parts[i];
      return segment === "*" || parts[i] !== "\0malformed";
    });
    if (matches) return { branch, params };
  }
  return undefined;
}

/** Keeps the previous object when nothing changed, so its readers do not update. */
function keep<T extends Record<string, string>>(previous: T, next: T): T {
  const keys = Object.keys(next);
  return keys.length === Object.keys(previous).length && keys.every((key) => previous[key] === next[key]) ? previous : next;
}

/** Connects URLs to views, using the browser's own history and ordinary links. */
export function createRouter({ routes, base = "" }: RouterOptions): Router {
  const branches = compile(routes);
  const root = `/${split(base).join("/")}`.replace(/\/$/, "");
  let latest = 0;
  let outlets = 0;
  /** This entry's place in history, to undo a denied back or forward. */
  let position = 0;
  let undoing = false;
  /** The history entry seen last, and its place. */
  let seen = { href: "", at: 0 };

  /** Gives an entry that the browser made for a jump within the page its place, which the router needs to undo a denied step. */
  const placeJump = () => {
    const { href } = location;
    const page = (url: string) => url.split("#")[0];
    let at = history.state?.axiom;
    if (typeof at !== "number" && page(href) === page(seen.href)) {
      // Repeating the same jump replaces its entry.
      at = seen.at + (href === seen.href ? 0 : 1);
      history.replaceState({ ...history.state, axiom: at }, "");
    }
    seen = { href, at: at ?? 0 };
  };

  const targetOf = (url: URL): Target | undefined => {
    const { origin, pathname } = url;
    if (origin !== location.origin || (pathname !== root && !pathname.startsWith(`${root}/`))) return;
    return { url, path: pathname.slice(root.length) || "/", query: Object.fromEntries(url.searchParams) };
  };

  const initial = targetOf(new URL(location.href));
  const [view, update] = fields(
    {
      path: initial?.path ?? "/",
      params: {} as Record<string, string>,
      query: initial?.query ?? {},
      pending: false,
      chain: [] as readonly Route[],
      outlet: () => Outlet(),
      navigate: async (to: string, options: { replace?: boolean } = {}) => {
        const url = /^(\/(?!\/)|[?#])/.test(to) ? new URL(to[0] === "/" ? root + to : to, location.href) : undefined;
        const target = url && targetOf(url);
        if (!target) throw new Error(`navigate() needs a path inside the application, such as "/products", but received "${to}".`);
        return open(target, options.replace ? "replace" : "push");
      },
      href: (path: string) => root + path,
    },
    "Router values",
  );

  const open = (target: Target, mode: Mode, redirects = 0): boolean | Promise<boolean> => {
    const token = ++latest;
    const found = match(branches, target.path);
    const chain = found?.branch.chain ?? [];
    const params = found?.params ?? {};
    const context: GuardContext = { path: target.path, params, query: target.query };

    const redirect = (to: string) => {
      const next = targetOf(new URL(root + to, location.origin));
      if (!next || to[0] !== "/" || redirects > 10) {
        report(new Error(redirects > 10 ? "too many redirects" : `"${to}" is not a path inside the application`), undefined, `Redirect from "${target.path}" failed`);
        return deny();
      }
      return open(next, mode === "push" ? "push" : "replace", redirects + 1);
    };

    const deny = () => {
      update({ pending: false });
      if (mode === "pop") {
        const at = history.state?.axiom;
        undoing = typeof at === "number" && at !== position;
        if (undoing) history.go(position - at);
      } else if (mode === "start") {
        // There is no earlier view to stay on.
        const fallback = match(branches.filter(({ segments }) => segments[0] === "*"), target.path);
        commit(target, "start", fallback?.branch.chain ?? [], fallback?.params ?? {});
      }
      return false;
    };

    /** Continues from guard `i`, synchronously for as long as guards answer synchronously. */
    const advance = (i: number): boolean | Promise<boolean> => {
      for (; i < chain.length; i++) {
        const route = chain[i]!;
        if (route.redirect && i === chain.length - 1) return redirect(route.redirect);
        if (!route.guard) continue;
        const failed = (error: unknown) => {
          report(error, undefined, `Guard for "${target.path}" failed`);
          return false;
        };
        let result: GuardResult | Promise<GuardResult>;
        try {
          result = route.guard(context);
        } catch (error) {
          result = failed(error);
        }
        if (result instanceof Promise) {
          update({ pending: true });
          const next = i + 1;
          // A newer navigation makes this answer irrelevant.
          return result.catch(failed).then((answer) => (token !== latest ? false : answer === true ? advance(next) : answer ? redirect(answer.redirect) : deny()));
        }
        if (result !== true) return result ? redirect(result.redirect) : deny();
      }
      if (!found) report(new Error("add a route with path \"*\" to show a not-found page"), undefined, `No route matches "${target.path}"`);
      commit(target, mode, chain, params);
      return true;
    };
    return advance(0);
  };

  const commit = (target: Target, mode: Mode, chain: readonly Route[], params: Record<string, string>) => {
    const { url, path, query } = target;
    const moved = path !== view.path;
    const at = history.state?.axiom ?? 0;
    position = at;
    if (mode === "push" && url.href !== location.href) history.pushState({ axiom: ++position }, "", url);
    else if (mode !== "pop") history.replaceState({ ...history.state, axiom: at }, "", url);
    seen = { href: location.href, at: position };
    update({ path, chain, params: keep(view.params, params), query: keep(view.query, query), pending: false });
    if (mode === "push" || mode === "replace") {
      void settled().then(() => {
        const anchor = url.hash && document.getElementById(decodeURIComponent(url.hash.slice(1)));
        if (anchor) anchor.scrollIntoView();
        else if (moved) scrollTo(0, 0);
      });
    }
  };

  const onPop = () => {
    placeJump();
    if (undoing) {
      undoing = false;
      return;
    }
    const target = targetOf(new URL(location.href));
    if (target) void open(target, "pop");
  };

  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.composedPath().find((node) => node instanceof HTMLAnchorElement && node.hasAttribute("href")) as HTMLAnchorElement | undefined;
    if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download") || link.relList.contains("external")) return;
    const url = new URL(link.href);
    const target = targetOf(url);
    // The browser handles other sites, files, unknown paths, and jumps within the page.
    if (!target || (url.hash && url.pathname + url.search === location.pathname + location.search)) return;
    if ((match(branches, target.path)?.branch.segments.at(-1) ?? "*") === "*") return;
    event.preventDefault();
    void open(target, "push");
  };

  const Outlet = component(function RouterOutlet() {
    if (!outlets++) {
      addEventListener("popstate", onPop);
      document.addEventListener("click", onClick);
      const target = targetOf(new URL(location.href));
      if (target) void open(target, "start");
      else report(new Error(`the page is not below the base path "${root}"`), undefined, "Router could not start");
    }
    onCleanup(() => {
      if (--outlets) return;
      latest++;
      removeEventListener("popstate", onPop);
      document.removeEventListener("click", onClick);
    });
    return () => {
      const { chain, params, query } = view;
      return chain.reduceRight<Renderable>((outlet, route) => {
        if (!route.component) return outlet;
        const { setup, props } = route.component({ params, query, outlet }) as ComponentView;
        return new ComponentView(setup, props, route);
      }, null);
    };
  });

  return view as Router;
}
