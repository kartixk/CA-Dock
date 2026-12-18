import { Suspense } from "react";
import { ChatView } from "./chat-view";

export default function Page() {
  return (
    <Suspense>
      <ChatView />
    </Suspense>
  );
}
