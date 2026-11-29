import App from "@/App";
import { bootstrapExtensionApp } from "@/bootstrap";
import "@/index.css";

void bootstrapExtensionApp((initialOptions) => (
  <App initialOptions={initialOptions} />
));
