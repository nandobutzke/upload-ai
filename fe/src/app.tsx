import { useRef, useState } from "react";
import { Github, Search, Upload } from "lucide-react";
import { Button } from "./components/shadcn/ui/Button";
import { Separator } from "./components/shadcn/ui/Separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./components/shadcn/ui/Tabs";
import { SearchChat, type ChatMessage } from "./components/SearchChat";
import { UploadWorkspace } from "./components/UploadWorkspace";
import { UploadFileProvider } from "./hooks/useUploadFile";
import { askQuestion, ragErrorMessage } from "./lib/ragApi";
import { cn } from "./lib/utils";

type WorkspaceTab = "upload" | "search";

export function App() {
  return (
    <UploadFileProvider>
      <Shell />
    </UploadFileProvider>
  );
}

function Shell() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("upload");
  const [isAsking, setIsAsking] = useState(false);
  const isAskingRef = useRef(false);
  const chatGenerationRef = useRef(0);
  const askAbortRef = useRef<AbortController | null>(null);

  function handleClear() {
    chatGenerationRef.current += 1;
    askAbortRef.current?.abort();
    setMessages([]);
  }

  async function handleSend(content: string) {
    const question = content.trim();
    if (!question || isAskingRef.current) return;

    const generation = chatGenerationRef.current;
    const controller = new AbortController();
    askAbortRef.current = controller;
    isAskingRef.current = true;
    setIsAsking(true);
    setMessages((current) => [
      ...current,
      { id: crypto.randomUUID(), role: "user", content: question },
    ]);

    const assistantId = crypto.randomUUID();
    let received = false;

    try {
      await askQuestion(
        question,
        (chunk) => {
          if (chatGenerationRef.current !== generation) return;

          received = true;
          setMessages((current) => {
            const index = current.findIndex((message) => message.id === assistantId);

            if (index === -1) {
              return [...current, { id: assistantId, role: "assistant", content: chunk }];
            }

            return current.map((message) =>
              message.id === assistantId
                ? { ...message, content: message.content + chunk }
                : message
            );
          });
        },
        controller.signal,
      );

      if (!received && chatGenerationRef.current === generation) {
        setMessages((current) => [
          ...current,
          {
            id: assistantId,
            role: "assistant",
            content: "Não foi possível falar com o servidor RAG local.",
          },
        ]);
      }
    } catch (error) {
      if (controller.signal.aborted || chatGenerationRef.current !== generation || received) {
        return;
      }

      setMessages((current) => [
        ...current,
        { id: assistantId, role: "assistant", content: ragErrorMessage(error) },
      ]);
    } finally {
      if (askAbortRef.current === controller) {
        askAbortRef.current = null;
        isAskingRef.current = false;
        setIsAsking(false);
      }
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="px-6 py-3 flex items-center justify-between border-b">
        <h1 className="text-xl font-bold">upload.ai</h1>

        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground">Desenvolvido com 💜 no NWL da Rocketseat</span>

          <Separator orientation="vertical" className="h-6" />

          <Button variant="outline">
            <Github className="w-4 h-4 mr-2" />
            Github
          </Button>
        </div>
      </header>

      <Tabs
        value={activeTab}
        onValueChange={(value) => setActiveTab(value as WorkspaceTab)}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="flex justify-center px-6 pt-4">
          <TabsList className="relative grid h-12 grid-cols-2 gap-0 overflow-hidden rounded-lg bg-muted p-1 text-muted-foreground">
            <span
              aria-hidden
              className={cn(
                "pointer-events-none absolute inset-y-1 left-1 z-0 w-[calc(50%-0.25rem)] rounded-md border transition-all duration-300 ease-out",
                activeTab === "upload"
                  ? "translate-x-0 border-emerald-500 bg-emerald-500/10"
                  : "translate-x-full border-sky-500 bg-sky-500/10"
              )}
            />

            <TabsTrigger
              value="upload"
              className={cn(
                "relative z-10 inline-flex min-w-[10rem] items-center justify-center gap-2 px-6 text-sm font-medium text-muted-foreground shadow-none transition-colors",
                "data-[state=active]:bg-transparent data-[state=active]:shadow-none",
                "data-[state=active]:text-emerald-500"
              )}
            >
              <Upload className="h-5 w-5" />
              Upload
            </TabsTrigger>

            <TabsTrigger
              value="search"
              className={cn(
                "relative z-10 inline-flex min-w-[10rem] items-center justify-center gap-2 px-6 text-sm font-medium text-muted-foreground shadow-none transition-colors",
                "data-[state=active]:bg-transparent data-[state=active]:shadow-none",
                "data-[state=active]:text-sky-500"
              )}
            >
              <Search className="h-5 w-5" />
              Search
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="upload" className="mt-0 hidden min-h-0 flex-1 flex-col data-[state=active]:flex">
          <UploadWorkspace />
        </TabsContent>

        <TabsContent value="search" className="mt-0 hidden min-h-0 flex-1 flex-col p-6 data-[state=active]:flex">
          <SearchChat
            messages={messages}
            onSend={handleSend}
            onClear={handleClear}
            disabled={isAsking}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
