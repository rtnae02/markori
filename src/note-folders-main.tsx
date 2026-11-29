import { NoteFoldersPage } from "@/note-folders-page";
import { bootstrapExtensionApp } from "@/bootstrap";
import "@/index.css";

void bootstrapExtensionApp(initialOptions => <NoteFoldersPage initialOptions={initialOptions} />);
