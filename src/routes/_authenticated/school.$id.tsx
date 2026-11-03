import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/school/$id")({
  component: SchoolLayout,
});

function SchoolLayout() {
  return <Outlet />;
}