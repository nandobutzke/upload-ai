import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";
import { ArrowUp, Trash2 } from "lucide-react";
import { Button } from "./shadcn/ui/Button";
import { Textarea } from "./shadcn/ui/Textarea";
import { cn } from "@/lib/utils";

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

type SearchChatProps = {
  messages: ChatMessage[];
  onSend: (content: string) => void;
  onClear: () => void;
  disabled?: boolean;
};

export function SearchChat({ messages, onSend, onClear, disabled = false }: SearchChatProps) {
  const [draft, setDraft] = useState("");
  const transcriptRef = useRef<HTMLDivElement>(null);
  const canSend = !disabled && draft.trim().length > 0;
  const hasHistory = messages.length > 0;

  useEffect(() => {
    const transcript = transcriptRef.current;

    if (!transcript) return;

    transcript.scrollTop = transcript.scrollHeight;
  }, [messages]);

  function submit() {
    if (!canSend) return;
    onSend(draft);
    setDraft("");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submit();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  }

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col">
      <div ref={transcriptRef} className="min-h-0 flex-1 overflow-y-auto">
        {hasHistory ? (
          <div className="flex flex-col gap-4 py-2">
            {messages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  "max-w-[80%] whitespace-pre-wrap break-words text-sm leading-relaxed",
                  message.role === "user"
                    ? "ml-auto rounded-2xl bg-muted px-4 py-3"
                    : "mr-auto px-1 py-1"
                )}
              >
                {message.content}
              </div>
            ))}
          </div>
        ) : (
          <div className="flex h-full items-center justify-center">
            <p className="text-sm text-muted-foreground">
              Faça uma pergunta sobre os vídeos transcritos.
            </p>
          </div>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-4 flex shrink-0 flex-col gap-3 rounded-3xl border bg-muted p-3"
      >
        <Textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder="Pergunte sobre os vídeos transcritos"
          className="min-h-[72px] resize-none border-0 bg-transparent p-2 shadow-none focus-visible:ring-0"
          aria-label="Pergunta"
        />

        <div className="flex items-center justify-between gap-2 px-1">
          {hasHistory ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClear}
              className="text-muted-foreground"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Limpar
            </Button>
          ) : (
            <span />
          )}

          <Button
            type="submit"
            size="icon"
            disabled={!canSend}
            className="rounded-full bg-sky-500 text-white hover:bg-sky-500/90 disabled:bg-sky-500/40"
            aria-label="Enviar"
          >
            <ArrowUp className="h-4 w-4" />
          </Button>
        </div>
      </form>
    </div>
  );
}
