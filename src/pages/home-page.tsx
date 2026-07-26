import { Blocks } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import type { AppMessages } from "@/i18n/messages";

export default function HomePage({
  messages,
}: {
  messages: AppMessages;
}) {
  return (
    <div className="flex min-h-[calc(100vh-52px)] items-center justify-center px-4 py-8">
      <EmptyState
        className="w-full"
        icon={<Blocks className="size-[22px]" />}
        title={messages.home.title}
        description={messages.home.description}
      />
    </div>
  );
}
