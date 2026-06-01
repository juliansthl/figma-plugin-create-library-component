import { render } from "preact";
import "@create-figma-plugin/ui/css/base.css";
import "./styles.css";
import { App } from "./app";

const root = document.getElementById("app");
if (root) render(<App />, root);
