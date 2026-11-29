import { LicensesPage } from "@/licenses-page";
import { bootstrapExtensionApp } from "@/bootstrap";
import "@/index.css";

void bootstrapExtensionApp(initialOptions => <LicensesPage initialOptions={initialOptions} />);
