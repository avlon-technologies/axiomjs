import "example-kit/style.css";
import { mount } from "axiomjs";
import { App } from "./App";
import { mockApi } from "./api";
import { cart } from "./cart";

mount(App, document.querySelector("#app"));

// For trying failures in the console: mockApi.fail("/products", 500); mockApi.delay("q=mug", 2000)
Object.assign(window, { mockApi });

if (new URLSearchParams(location.search).has("devtools")) {
  void import("example-kit/devtools").then(({ showHistory }) => showHistory({ Cart: cart }));
}
