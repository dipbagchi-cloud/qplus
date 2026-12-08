"use client";

import { OnSubmitProps } from "@/hooks/useChatController";
import { useCurrentAgent } from "@/lib/agents/hooks";
import { CornerDownRight } from "lucide-react";
import { cn } from "@opal/utils";

export interface SuggestionsProps {
  onSubmit: (props: OnSubmitProps) => void;
}

export default function Suggestions({ onSubmit }: SuggestionsProps) {
  const currentAgent = useCurrentAgent();

  if (!currentAgent?.starter_messages?.length) {
    return null;
  }

  const handleSuggestionClick = (message: string) => {
    onSubmit({
      message,
      currentMessageFiles: [],
      deepResearch: false,
    });
  };

  return (
    <div className="max-w-(--app-page-main-content-width) w-full pt-2 pb-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full">
        {currentAgent.starter_messages.map(({ name, message }, index) => (
          <button
            key={index}
            type="button"
            onClick={() => handleSuggestionClick(message)}
            className={cn(
              "group text-left rounded-16 bg-background-neutral-00/85 hover:bg-background-neutral-00",
              "border border-border-01 hover:border-[#343CED]",
              "p-4 flex flex-col justify-between gap-3 min-h-[96px]",
              "hover:shadow-[0_10px_28px_-12px_rgba(52,60,237,0.2)] transition-all duration-150 cursor-pointer"
            )}
          >
            <div className="flex flex-col gap-1 min-w-0">
              {name && (
                <span className="text-[11px] font-bold uppercase tracking-wider text-theme-primary-05 truncate">
                  {name}
                </span>
              )}
              <span className="text-sm font-medium text-text-05 line-clamp-2 leading-snug group-hover:text-theme-primary-05 transition-colors">
                {message}
              </span>
            </div>
            <CornerDownRight className="h-4 w-4 text-text-03 group-hover:text-theme-primary-05 group-hover:translate-x-0.5 transition-all" />
          </button>
        ))}
      </div>
    </div>
  );
}
