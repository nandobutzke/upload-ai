import { DragEvent, useState } from "react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "../shadcn/ui/Dialog";

import { FileAudio } from "lucide-react";
import useUploadFile from "@/hooks/useUploadFile";
import { Button } from "../shadcn/ui/Button";
import { cn } from "@/lib/utils";

function pickMp3(files: FileList | null | undefined) {
  if (!files?.length) {
    return null;
  }

  return Array.from(files).find((file) => file.name.toLowerCase().endsWith(".mp3")) ?? null;
}

export function VideoSelectorModal() {
  const { previewUrl, handleSelectedFile, handleDroppedFile, status } = useUploadFile();
  const isBusy = status === "uploading" || status === "transcribing";
  const [isDragging, setIsDragging] = useState(false);

  function handleDragOver(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    event.stopPropagation();

    if (isBusy) {
      return;
    }

    setIsDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);

    if (isBusy) {
      return;
    }

    const file = pickMp3(event.dataTransfer.files);

    if (file) {
      handleDroppedFile(file);
    }
  }

  const dropZoneClass = cn(
    "relative w-full border flex rounded-md aspect-video cursor-pointer border-dashed text-sm flex-col gap-2 items-center justify-center text-muted-foreground hover:bg-primary/5",
    isDragging && !isBusy && "border-primary bg-primary/5",
    isBusy && "pointer-events-none opacity-60"
  );

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className={dropZoneClass}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <FileAudio className="w-4 h-4" />
          {previewUrl ? "MP3 selecionado" : "Selecione ou arraste um MP3"}
        </button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[700px]">
        <DialogHeader>
          <DialogTitle>Selecione um áudio</DialogTitle>
          <DialogDescription>
            Escolha ou arraste um arquivo .mp3. A prévia usa o arquivo neste computador.
          </DialogDescription>
        </DialogHeader>

        {previewUrl && (
          <audio src={previewUrl} controls preload="metadata" className="w-full" />
        )}

        <label
          htmlFor="audio"
          className={cn(dropZoneClass, "text-lg")}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <FileAudio className="w-4 h-4" />
          Selecione ou arraste um MP3
        </label>

        <input
          type="file"
          id="audio"
          accept=".mp3,audio/mpeg"
          className="sr-only"
          onChange={handleSelectedFile}
          disabled={isBusy}
        />

        <DialogFooter className="self-end">
          <DialogClose asChild>
            <Button type="button">Usar este áudio</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
