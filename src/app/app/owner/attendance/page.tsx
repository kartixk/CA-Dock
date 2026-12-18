import { Suspense } from "react";
import { AttendanceView } from "./attendance-view";

export default function Page() {
  return (
    <Suspense>
      <AttendanceView />
    </Suspense>
  );
}
