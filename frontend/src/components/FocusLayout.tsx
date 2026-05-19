import { Outlet } from "react-router-dom";

export default function FocusLayout() {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col safe-pt safe-pb">
      <main className="flex-1 px-4 py-4">
        <Outlet />
      </main>
    </div>
  );
}
