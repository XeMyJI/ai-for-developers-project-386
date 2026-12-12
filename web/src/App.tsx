import { BrowserRouter, Route, Routes } from "react-router";
import { Layout } from "./components/Layout.tsx";
import { AdminPage } from "./pages/Admin.tsx";
import { BookPage } from "./pages/Book.tsx";
import { HomePage } from "./pages/Home.tsx";
import { SchedulePage } from "./pages/Schedule.tsx";

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="book" element={<BookPage />} />
        <Route path="book/:meetingTypeId" element={<SchedulePage />} />
        <Route path="admin" element={<AdminPage />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
