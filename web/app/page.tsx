import { isAuthed } from "@/lib/auth";
import App from "./app";
import Login from "./login";

export const dynamic = "force-dynamic";
export default async function Page() {
  return (await isAuthed()) ? <App /> : <Login ready={!!process.env.APP_PASSWORD && !!process.env.APP_SECRET} />;
}
