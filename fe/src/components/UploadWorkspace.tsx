import { Database } from "lucide-react";
import { Button } from "./shadcn/ui/Button";
import { Textarea } from "./shadcn/ui/Textarea";
import { Label } from "./shadcn/ui/Label";
import VideoInputForm from "./VideoInputForm";
import useUploadFile from "../hooks/useUploadFile";
import { DEV_MODE } from "@/lib/devMode";

export function UploadWorkspace() {
  const {
    transcription,
    statusLabel,
    indexStatus,
    canIndex,
    handleIndex,
    handleTranscriptionChange,
  } = useUploadFile();

  return (
    <main className="flex-1 p-6 flex gap-6">
      <div className="flex flex-col flex-1 gap-4">
        <div className="space-y-2 flex-1 flex flex-col">
          <Label htmlFor="transcription">Transcrição</Label>
          <Textarea
            id="transcription"
            className="resize-none p-4 leading-relaxed flex-1 min-h-[240px]"
            placeholder={
              DEV_MODE
                ? "Digite ou cole uma transcrição (DEV MODE), ou aguarde o processamento do MP4."
                : "A transcrição aparece aqui quando o processamento terminar."
            }
            readOnly={!DEV_MODE}
            value={transcription}
            onChange={DEV_MODE ? handleTranscriptionChange : undefined}
          />
        </div>

        <p className="text-sm text-muted-foreground">
          Status: {statusLabel}.{" "}
          {DEV_MODE
            ? "DEV MODE: o botão de indexar libera com qualquer texto na transcrição."
            : "O botão de indexar libera quando a transcrição fica concluída."}
        </p>

        <Button
          type="button"
          onClick={handleIndex}
          disabled={!canIndex}
          className="w-fit"
        >
          {indexStatus === "indexing"
            ? "Indexando..."
            : "Indexar no banco vetorial"}
          <Database className="w-4 h-4 ml-2" />
        </Button>

        {indexStatus === "indexed" && (
          <p className="text-sm text-muted-foreground">Indexado com sucesso.</p>
        )}
      </div>

      <aside className="w-80 space-y-6">
        <VideoInputForm />
      </aside>
    </main>
  );
}
